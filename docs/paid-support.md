# Service support rollout

Keep outbound delivery off in local development. Production uses the single-use ticket scheduler and verified email only.

## What changed

Existing Razorpay reconciliation, payment operator alerts, application progress, staff authentication and the notification outbox remain the source systems. A captured service checkout creates one private case. An order without an application can progress independently. Existing paid receipts get a silent history entry without changed prices, fabricated events or backdated messages. Free Udyam preparation uses a linked application instead of a checkout. A support reference identifies a case and never authorizes access.

The dashboard is account-wide. Application and receipt panels show the matching case. Refresh fetches current state. Customer-visible history includes the last ten recorded events. Application updates come from trusted changes to status or certificate linkage. This does not poll an authority or imply filing, approval, instant response or a guaranteed coordinator. A follow-up appears in Control Center → Service support. Only an eligible assigned coordinator can reply, acknowledge contact, or publish order-only stages. Replies are predefined to keep private notes and documents out of messages. Use existing channels for detailed conversations. No WhatsApp chat inbox or email reply ingestion is included.

## Udyam support

A linked Udyam submission ready for review opens a case without a payment. The roster assignment is mirrored to the application. The acknowledgement, follow-ups, progress and certificate notifications use the same verified email preference and scheduler. WhatsApp is excluded for Udyam. Older linked applications awaiting review join silently. The one-time acknowledgement helper is operator-only and protected against repeats. Do not bulk replay it. A provider ID indicates acceptance, not inbox delivery.

Find the application reference in Service support. Check the original application under Applications before contacting the customer. Never request an OTP. Complete only after verifying the actual issued certificate. The internal checkout key is a case identifier for free Udyam. Financial reporting must continue to join real checkout records only.

## Before enabling in production

1. Rehearse the migration in staging against a full schema. Deploy the updated control-center and paid-support functions, then the clients. Preserve the existing JWT requirement on control-center. The dispatcher consumes a short-lived ticket once per scheduled invocation. Meta callbacks use HMAC verification of the original bytes. Keep all secrets server-side.
2. Confirm staff duty schedules and approved customer-facing names. Add the real active staff UUIDs with application.update permission to private.support_roster via a trusted operator. Example parameterized SQL follows. Never use customer names, private staff emails or invented names. New cases prefer the eligible application assignee and otherwise use the roster with the fewest open support cases. This is a separate contact role and grants no filing rights.

```sql
insert into private.support_roster(staff, public_name) values ($1, $2);
-- To transfer one case to an eligible staff member
update private.support_cases set coordinator=$1 where checkout=$2;
-- Off-duty staff disappear from customer views. Review and transfer their cases.
update private.support_roster set available=false where staff=$1;
```

3. Check the unassigned queue including historical orders. Use Take this case for individual assignments. Review pending requests oldest first every shift. Assignment changes can send updates once delivery is enabled. Check both staff and customer accounts before promoting the feature.
4. For email, configure RESEND_API_KEY and RESEND_FROM_EMAIL with a verified sender. Transactional email defaults on for confirmed account email addresses when enabled. Customers can turn it off before paying and in their workspace. Review the English and Hindi notices and provider arrangements before activation.
5. Configure WA_PHONE_ID, WA_GRAPH_VERSION (supported version including v), WA_LANGUAGE, WA_TEMPLATE, WA_TOKEN, WA_VERIFY_TOKEN and WA_APP_SECRET for WhatsApp Cloud API. Register the paid-support function URL with Meta for messages and verification. Use the corresponding WhatsApp number in international digits without a plus in the settings table. Obtain approval for a utility template with two positional body parameters, case reference and event label. Suggested text follows.

> RegisterBox case {{1}} has an update. {{2}}. Sign in at https://www.registerbox.in/dashboard to check progress or request a follow-up. Reply STOP to disconnect.

6. The support_dispatch_tickets migration enables pg_net. Use [Supabase Cron](https://supabase.com/docs/guides/functions/schedule-functions) and pg_net with the correct project reference. The function validates a fresh database-issued ticket on each run. After the roster is configured, request a test via the following SQL, then verify its HTTP status in net._http_response. This only sends to the Resend test mailbox.

```sql
select private.invoke_support_worker('qbubmmwtycupfqbbmqpu','probe');
```

7. After the successful probe, run scripts/configure-support-email.sql to schedule every minute and enable email. Confirm 204 responses and successful cron runs. Leave whatsapp_number null until a separate WhatsApp rollout.

8. WhatsApp linking requires the signed-in customer to send the generated START text within ten minutes from their own WhatsApp. The verified inbound sender is used. Checkout phone numbers are never auto-enrolled. A number can link to only one account. STOP removes the number and cancels queued WhatsApp updates. An already dispatched message cannot be recalled.

## Monitoring and pause

The worker claims up to ten jobs per minute per scheduled invocation. Track queue depth and age. Jobs expire after 24 hours. Explicit rate limits retry up to four total attempts. Timeouts and ambiguous outcomes are held for manual reconciliation. Email uses a [Resend idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys). Sent means accepted by the provider. Check provider dashboards for actual delivery, bounces and template errors. Never retry uncertain sends blindly. Inspect Control Center → Notification Jobs and the following counts.

```sql
select channel,status,error_code,count(*),min(created_at)
from public.notification_runs where template_key='paid_support_v1'
group by channel,status,error_code;
select count(*) filter(where r.staff is null) as unassigned,
 count(*) filter(where requested_at is not null) as pending, min(requested_at) as oldest_request
from private.support_cases c join public.service_checkout_orders o on o.id=c.checkout
left join private.support_available r on r.staff=c.coordinator
where o.provider_mode='live' and o.status='paid';
```

To pause, set email_ready=false and whatsapp_number=null, unschedule the cron job and review or cancel outstanding paid_support_v1 jobs. Keep inbound STOP handling active. Preserve payment records and all unrelated notification templates. Include private support records in account deletion and retention reviews.

## Review and measurement

Run the support worker tests with Node 25, scripts/preview-paid-support.mjs, and scripts/test-support-db.mjs with @electric-sql/pglite in NODE_PATH. The database fixture uses isolated Postgres with minimal auth and order tables and the repository notification_runs definition. It does not replace full staging tests.

After publication inspect the homepage, GST registration, filing and Bengaluru FSSAI pages in Search Console. Verify rendered copy, canonical, sitemap and crawl date. Keep signed-in routes private. Compare 28 days against the preceding 28 days by landing page, device and non-brand query group. Separate India GST registration, urgent GST, return filing and Bangalore food licence queries. Measure qualified enquiries, checkout starts and confirmed orders alongside impressions, clicks and CTR. Compare service outcomes such as unassigned orders, time to first staff response, repeat follow-ups, opt-outs and provider failures. Keep customer details out of analytics. Search Console cannot establish which page change caused an outcome.

## Local interactive review

Run from the website checkout using Node 25. Keep review tooling outside the application dependencies.

```sh
npm install --prefix /private/tmp/rb-geo-review @electric-sql/pglite@0.6.4 esbuild@0.28.2
NODE_PATH=/private/tmp/rb-geo-review/node_modules node scripts/support-review/server.mjs
```

Visit http://127.0.0.1:4177/ and /admin and /inbox. Preview sessions share one in-memory fixture. Reset clears only the sample orders. Customer and staff panels are real components with fixture identity, navigation and data adapters. Only the support flow is wired. Simulate payment exercises the paid database transition. The in-memory provider mode is deliberately live so the dispatcher runs, but all outbound requests are intercepted. Neither the Supabase HTTP stack, Razorpay, staff sign-in nor Resend delivery is exercised here.

## Campaign and outcome review

Keep the attached CSV as draft copy only. Before enabling, confirm coordinator staffing, a verified sender, an actual approved recipient test, successful queue processing and follow-up acknowledgement in staging. Leave WhatsApp activation and promotion for a later release. Keep the two markets separate. Test the support message against existing wording with the same offer, bidding, geography and landing page. Use separate measured periods or a controlled campaign experiment. Do not enable automated claims about response times or government decisions.

Supabase baseline from 25 November to 22 December 2026 inclusive, India time, all services combined. There were 13 callback requests, 9 currently contacted, no service checkout records in any mode, and no captured live orders by paid date. There was no historical qualification or satisfaction field. Check for other checkout channels before drawing sales conclusions.

After release use scripts/support-outcomes.sql for two complete 28-day cohorts. A qualified enquiry requires confirmed service eligibility and interest in buying. Closing preserves prior qualification. Moving back to New or Contacted reverses it. Paid conversion here means captured live orders divided by created live orders in the same creation cohort. These are gross orders before refunds. A zero denominator has no conversion rate. Support satisfaction is the latest optional 1–5 rating per order after a staff reply. Report response volume with the average. These aggregate data cannot tie an individual ad click to an order. Compare campaign traffic in Ads separately and verify conversion attribution before scaling. No private events or customer information go to ad platforms from these changes.
