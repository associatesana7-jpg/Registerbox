# GST and Bengaluru FSSAI release review

The public website uses the shared TypeScript catalogue. Each deployed Edge Function bundles its own copy. On 22 December 2026 the live services row already held ₹1,999, while the deployed public catalogue, create-order and payment-journey each contained 299900 paise. Updating the row alone cannot change a checkout. The separate legacy GST registration database fee is ₹999, while the public registration offer and service checkout are ₹1,999. This change leaves the legacy GST price untouched.

## Before launch

1. Review the address boundary with operations. The check uses the declared premises city (Bengaluru or Bangalore), district, state, PIN format and confirmation. Staff must still verify premises proof and Basic scope. A missing or ambiguous address cannot use fixed checkout. Other cities can use the official FoSCoS portal.
2. Compare migration history before applying the targeted Bengaluru migration. The earlier free Udyam migration was recorded remotely under a different timestamp. Do not replay unrelated migrations.
3. Test the migration locally with scripts/test-bengaluru-food-scope.sql. Run the checkout suites and generate the service feed. Export web and run scripts/check-service-build.mjs against the export directory.
4. After approval, apply the targeted migration and release create-order and payment-journey with JWT checks enabled, then public-service-catalog with the existing anonymous GET contract. Check the returned amountPaise for fssai-licence is 199900 and Udyam is zero. Verify only eligible linked Bengaluru applications can start payment in a test environment. Reconcile any stale pending ₹2,999 orders before allowing retries. Never rewrite historic payments.
5. Release the website with the same catalogue. Recheck the three public surfaces, sign-in return paths and the first annual fee disclosure. Confirm mobile application distribution separately if native clients are in use.

## Measurement

Keep existing canonical URLs. Compare 28 days before and after release using Search Console Web, India. Split GST registration, filing and nil filing, retaining a separate Bengaluru GST segment. For FSSAI monitor Bangalore and Bengaluru variants plus kitchen and restaurant queries. Track enquiries, serviceable premises, submitted applications and verified orders by landing page. Separate free nil filing from paid conversions. Do not attribute individual orders to specific organic search terms.
