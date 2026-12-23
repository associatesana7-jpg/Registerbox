import { createClient } from 'npm:@supabase/supabase-js@2.117.1';
import { corsHeaders } from 'npm:@supabase/supabase-js@2.117.1/cors';

const productionOrigins = new Set(['https://www.registerbox.in', 'https://registerbox.in']);
const services: Record<string, string> = {
  gst_registration: 'GST registration',
  gst_returns: 'GST returns & filing',
  company: 'Private limited company',
  llp: 'LLP registration',
  food: 'FSSAI / food licence',
  udyam: 'Udyam (MSME) registration',
  retail: 'Shop & establishment registration',
  gst: 'GST returns & filing',
  gst_nil: 'Free nil GST filing',
  trademark: 'Trademark application',
  income_tax: 'Income tax filing',
  mca: 'MCA compliance',
  dsc: 'Digital signature certificate',
  proprietorship: 'Proprietorship & GST packages',
  new: 'Start a business',
  online: 'Online & ecommerce business',
  manufacturing: 'Manufacturing business',
  branch: 'Business branch',
  existing: 'Business compliance check',
  other: 'Other business service',
};

function isAllowedOrigin(origin: string | null) {
  return Boolean(origin && (productionOrigins.has(origin) || /^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin)));
}

function cors(origin: string | null) {
  return {
    'Access-Control-Allow-Origin': isAllowedOrigin(origin) ? origin! : 'https://www.registerbox.in',
    'Access-Control-Allow-Headers': corsHeaders['Access-Control-Allow-Headers'],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function json(origin: string | null, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function cleanName(value: unknown) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, 80);
}

function optionalText(value: unknown, maxLength: number) {
  if (typeof value !== 'string') return null;
  return value.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLength) || null;
}

Deno.serve(async (request) => {
  const origin = request.headers.get('Origin');
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors(origin) });
  if (request.method !== 'POST') return json(origin, { error: 'Method not allowed.' }, 405);
  if (!isAllowedOrigin(origin)) return json(origin, { error: 'This request origin is not allowed.' }, 403);
  if (Number(request.headers.get('content-length') || 0) > 4096) return json(origin, { error: 'Request too large.' }, 413);

  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).length > 4096) return json(origin, { error: 'Request too large.' }, 413);
    let body: Record<string, unknown> | null = null;
    try {
      const parsed = JSON.parse(rawBody);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) body = parsed;
    } catch { /* Return the same validation message for malformed JSON. */ }
    if (!body) return json(origin, { error: 'Enter your callback details again.' }, 400);
    if (typeof body.website === 'string' && body.website.trim()) return json(origin, { ok: true });

    const startedAt = typeof body.startedAt === 'number' ? body.startedAt : 0;
    const elapsed = Date.now() - startedAt;
    if (Number.isFinite(startedAt) && elapsed >= 0 && elapsed < 4_000) {
      return json(origin, { error: 'Please wait a few seconds and submit again. Your details are still here.' }, 400);
    }
    if (!Number.isFinite(startedAt) || elapsed < 0 || elapsed > 86_400_000) {
      return json(origin, { error: 'Please refresh the page and try again.' }, 400);
    }

    const fullName = cleanName(body.fullName);
    const phone = typeof body.phone === 'string' ? body.phone.replace(/\D/g, '') : '';
    const serviceKey = typeof body.serviceKey === 'string' ? body.serviceKey : '';
    const email = optionalText(body.email, 254)?.toLowerCase() || null;
    const businessName = optionalText(body.businessName, 160);
    const packageName = optionalText(body.packageName, 160);
    const message = optionalText(body.message,700);
    const inlineEnquiry = body.formVersion === 'service-enquiry-v1';
    const sourcePath = typeof body.sourcePath === 'string' && /^\/(?!\/)[^\s\\]{0,239}$/.test(body.sourcePath) ? body.sourcePath : '/';
    const locale = typeof body.locale === 'string' && /^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(body.locale) ? body.locale : 'en';

    if (fullName.length < 2 || /https?:\/\/|www\./i.test(fullName)) return json(origin, { error: 'Enter your name.' }, 400);
    if (!/^[6-9][0-9]{9}$/.test(phone)) return json(origin, { error: 'Enter a valid 10-digit Indian mobile number.' }, 400);
    if ((inlineEnquiry && !email) || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return json(origin, { error: 'Enter a valid email address.' }, 400);
    if (!services[serviceKey]) return json(origin, { error: 'Choose the service you need.' }, 400);
    if (body.callbackConsent !== true) return json(origin, { error: 'Please allow RegisterBox to call about this request.' }, 400);

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const cutoff = new Date(Date.now() - 10 * 60_000).toISOString();
    let recentQuery = admin
      .from('website_callback_leads')
      .select('id')
      .eq('phone', phone)
      .eq('service_key', serviceKey)
      .eq('source_path', sourcePath)
      .gte('created_at', cutoff);
    // A corrected email, business or package is a new enquiry, not a discarded retry.
    // Legacy popup requests match null fields without overwriting richer enquiries.
    recentQuery = email === null ? recentQuery.is('email', null) : recentQuery.eq('email', email);
    recentQuery = businessName === null ? recentQuery.is('business_name', null) : recentQuery.eq('business_name', businessName);
    recentQuery = packageName === null ? recentQuery.is('package_name', null) : recentQuery.eq('package_name', packageName);
    recentQuery = message === null ? recentQuery.is('message', null) : recentQuery.eq('message', message);
    const { data: recent, error: recentError } = await recentQuery.limit(1).maybeSingle();
    if (recentError) throw recentError;
    if (recent) return json(origin, { ok: true, duplicate: true, messageAccepted: Boolean(message) });

    const { error } = await admin.from('website_callback_leads').insert({
      full_name: fullName,
      phone,
      email,
      message,
      business_name: businessName,
      package_name: packageName,
      service_key: serviceKey,
      service_label: services[serviceKey],
      source_path: sourcePath,
      locale,
      consent_version: inlineEnquiry ? 'service-enquiry-v1-2026-10-31' : 'callback-v1-2026-10-26',
    });
    if (error) throw error;
    return json(origin, { ok: true, messageAccepted: Boolean(message) });
  } catch (error) {
    console.error('Public lead intake failed', error instanceof Error ? error.message.slice(0, 240) : 'Unknown error');
    return json(origin, { error: 'We could not save the callback request. Please call or WhatsApp RegisterBox.' }, 500);
  }
});
