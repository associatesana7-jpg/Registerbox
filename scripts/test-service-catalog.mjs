import test from 'node:test';
import assert from 'node:assert/strict';
import { servicePackages } from '../supabase/functions/_shared/service-catalog.ts';

test('public catalogue and checkout agree on amounts and scope without a database', async () => {
  let handler;
  globalThis.Deno = { serve(fn) { handler = fn; } };
  try {
    await import('../supabase/functions/public-service-catalog/index.ts');
    const call = method => handler(new Request('https://example.invalid', { method }));
    assert.equal(call('OPTIONS').status, 204);
    assert.equal(call('POST').status, 405);
    const catalog = await call('GET').json();
    assert.equal(catalog.schemaVersion, 1);
    assert.equal(catalog.currency, 'INR');
    assert.deepEqual(catalog.packages, servicePackages.map(item => ({ ...item, tag: item.tag ?? null })));
    const food = catalog.packages.find(item => item.id === 'fssai-licence');
    assert.equal(food.amountPaise, 199900);
    assert.match(food.feeNote, /Bengaluru only/);
    assert.equal(catalog.packages.find(item => item.id === 'udyam-registration').amountPaise, 0);
  } finally {
    delete globalThis.Deno;
  }
});
