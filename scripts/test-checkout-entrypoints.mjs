import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

const jsx = (type, props) => ({ type, props });
const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : value && typeof value === 'object' ? [value, ...nodes(value.props?.children)] : [];
function load(filename, modules = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { exports, require(name) {
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'Fragment' };
    if (name in modules) return modules[name];
    throw new Error(`Unexpected dependency in ${filename}: ${name}`);
  } }, { filename });
  return exports;
}
const catalogue = load('supabase/functions/_shared/service-catalog.ts');
const content = load('src/components/website/content.ts');

function render(packageId, signedIn = false, pending = null) {
  const account = { session: signedIn ? { user: { id: 'fixture-user', email: 'fixture@example.test' } } : null, business: {}, loadingSession: false };
  const screen = load('src/components/website/checkout.web.tsx', {
    'expo-router': { Redirect: props => jsx('Redirect', props), Link: 'Link', useLocalSearchParams: () => ({ package: packageId }) },
    react: { useEffect() {}, useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}], useRef: initial => ({ current: initial }), useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot() },
    '@/hooks/use-app': { useApp: () => account }, '@/lib/service-catalog': catalogue,
    '@/lib/application-checkout.web': { isApplicationId: () => false },
    '@/components/paid-support': { PaidSupport: 'PaidSupport' },
    '@/components/application-payment-card.web': { ApplicationPaymentCard: 'ApplicationPaymentCard' },
    '@/lib/payment-journey.web': { usePaymentJourney: () => null },
    '@/lib/razorpay-checkout.web': { readPendingCheckout: () => pending },
    './brand.web': { WebBrand: 'WebBrand' }, './content': content, './seo.web': { Seo: 'Seo' }, './checkout.css': {},
  }).default();
  return nodes(screen.type(screen.props));
}

test('legacy Udyam checkout opens the free service for guests and members', () => {
  for (const signedIn of [true, false]) {
    const tree = render('udyam-registration', signedIn);
    assert.equal(tree[0].type, 'Redirect');
    assert.equal(tree[0].props.href, '/services/udyam-registration');
  }
});

test('all paid registration checkout actions preserve the selected category through guest sign-in', () => {
  for (const [packageId, category] of [['gst-registration', 'gst_registration'], ['fssai-licence', 'food'], ['shop-establishment', 'retail']]) {
    const links = render(packageId).filter(node => node.type === 'Link' && node.props.className === 'rb-ck-primary');
    assert.equal(links.length, 3, `${category}: early summary, details and order summary actions`);
    for (const link of links) {
      assert.equal(link.props.href.pathname, '/auth');
      assert.equal(link.props.href.params.next, `/onboarding/application?category=${category}`);
    }
  }
});

test('signed-in registration customers proceed directly to the correct application', () => {
  for (const [packageId, category] of [['gst-registration', 'gst_registration'], ['fssai-licence', 'food'], ['shop-establishment', 'retail']]) {
    const links = render(packageId, true).filter(node => node.type === 'Link' && node.props.className === 'rb-ck-primary');
    assert.equal(links.length, 3);
    for (const link of links) assert.equal(link.props.href, `/onboarding/application?category=${category}`);
  }
});

test('non-registration guest checkout retains its existing selected-package return path', () => {
  const links = render('digital-signature-individual').filter(node => node.type === 'Link' && node.props.className === 'rb-ck-primary');
  assert.equal(links.length, 3);
  for (const link of links) {
    assert.equal(link.props.href.pathname, '/auth');
    assert.equal(link.props.href.params.next, '/checkout?package=digital-signature-individual');
  }
});

test('pending payments without an authoritative order amount never claim today’s catalogue fee as the recorded total', () => {
  const tree = render('digital-signature-individual', true, { package_id: 'digital-signature-individual', user_id: 'fixture-user', razorpay_payment_id: 'pay_previous', razorpay_order_id: 'order_previous' });
  const price = tree.find(node => node.props?.className === 'rb-ck-quick-price');
  assert(price);
  assert.equal(price.props.children[0].props.children, 'Verify total');
});

test('legacy compliance checkout skips free Udyam even with a stale database price', async () => {
  const writes = [];
  const supabase = {
    rpc: async () => ({ data: [{ service_slug: 'udyam', service_fee: 499 }] }),
    from(table) {
      return {
        select: () => ({ in: (_, slugs) => ({ data: slugs.map(slug => ({ id: slug, service_fee: slug === 'udyam' ? 499 : 100 })) }) }),
        insert(values) {
          writes.push([table, values]);
          return { select: () => ({ single: () => ({ data: { id: 'fixture' } }) }) };
        },
      };
    },
  };
  const api = load('src/lib/registerbox-api.ts', {
    'expo-document-picker': {}, 'expo-file-system': {}, '@/lib/supabase': { supabase },
    '@/lib/privacy-center': {}, '@/lib/auth-gateway': {},
  });
  assert.equal((await api.runComplianceScan('fixture'))[0].fee, 0);
  await assert.rejects(api.createCheckout('fixture', ['fssai']), /Bengaluru food application/);
  const free = await api.createCheckout('fixture', ['udyam', 'udyam-registration']);
  assert.equal(free.orderId, null);
  assert.equal(free.amount, 0);
  assert.equal(writes.length, 0);
  const mixed = await api.createCheckout('fixture', ['udyam', 'other']);
  assert.equal(mixed.amount, 118);
  assert.equal(writes[1][1].length, 1);
  assert.equal(writes[1][1][0].service_id, 'other');
});

test('Udyam cases keep their records and historical amounts without offering another checkout', () => {
  const scope = load('supabase/functions/_shared/application-checkout.ts');
  for (const status of ['new', 'pending_payment', 'paid', 'authorized']) {
    const application = {
      id: 'case', services: { slug: 'udyam', name: 'Udyam' },
      orders: status === 'new' ? [] : [{ id: 'old', status, amount: 49900, package_id: 'udyam-registration' }],
    };
    const { ApplicationPaymentCard } = load('src/components/application-payment-card.web.tsx', {
      'expo-router': { Link: 'Link' },
      react: { useEffect() {}, useState: value => [value === null ? application : value, () => {}] },
      '@/hooks/use-app': { useApp: () => ({ session: { user: { id: 'owner' } } }) },
      '@/lib/application-checkout.web': { ...scope, isApplicationId: () => true },
      '@/lib/service-catalog': catalogue,
      '@/lib/razorpay-checkout.web': { readPendingCheckout: () => assert.fail('Udyam must not reopen checkout') },
      '@/lib/payment-journey.web': { usePaymentJourney: context => assert.equal(context, null) },
      './website/content': content, './website/application-payment.css': {},
    });
    const card = ApplicationPaymentCard({ applicationId: application.id });
    const tree = card.type(card.props);
    const markup = JSON.stringify(tree);
    assert.match(markup, /application-details/);
    assert.doesNotMatch(markup, /Review & pay|Request my service quote|\/checkout/);
    if (['paid','authorized'].includes(status)) {
      assert.match(markup, /₹499/);
      assert.match(markup, status === 'paid' ? /Payment verified/ : /capture pending/);
    } else {
      assert.match(markup, /Free Udyam preparation · ₹0/);
      assert.doesNotMatch(markup, /₹499/);
    }
  }
});
