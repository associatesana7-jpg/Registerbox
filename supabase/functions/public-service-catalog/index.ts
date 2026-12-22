import { servicePackages } from '../_shared/service-catalog.ts';

// Public projection only. Keep the existing GET contract and the checkout price source.
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Cache-Control': 'public, max-age=60',
  'Content-Type': 'application/json; charset=utf-8',
};
const catalog = {
  schemaVersion: 1, currency: 'INR',
  packages: servicePackages.map(({ id, serviceCategory, title, description, amountPaise, currency, billingLabel, includes, feeNote, tag }) =>
    ({ id, serviceCategory, title, description, amountPaise, currency, billingLabel, includes, feeNote, tag: tag ?? null })),
};

Deno.serve((request: Request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'GET') return new Response(JSON.stringify({ error: 'Method not allowed.' }), {
    status: 405, headers: { ...headers, Allow: 'GET, OPTIONS', 'Cache-Control': 'no-store' },
  });
  return new Response(JSON.stringify(catalog), { headers });
});
