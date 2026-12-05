# PDF tools release — 5 December 2026

This release adds 28 PDF editing, organisation, protection and inspection workflows and permanent URLs for those tools plus all 12 existing converter modes. The `/tools` directory links to every canonical page. Each page exports its tool heading, instructions, self canonical, unique title/description, WebApplication and breadcrumb structured data as HTML. Tool pages are public; the private workspace shell is not used.

The full production URL list is generated in `public/pdf-tool-urls.txt`, with names and descriptions in `public/pdf-tools.json`. All 40 URLs are in the main sitemap. Legacy `/tools/pdf-tools?tool=…` links permanently redirect to the corresponding clean URL; the old default points to `/tools/pdf-studio`. Normal builds regenerate discovery files from `src/data/pdf-routes.json`.

Release validation:

- 23 PDF engine/ordering checks pass.
- Existing converter suite: 58 pass, one existing skip.
- Nine browser download categories independently verified with `scripts/verify-browser-pdf-expanded.mjs`.
- `scripts/check-pdf-tool-urls.mjs dist` verifies all 40 HTML pages, self canonicals, metadata, application schema, public directory links, sitemap entries and legacy redirects.
- Public link checker passes across 236 public pages and 234 sitemap URLs.
- Lint, TypeScript and production static export pass.
- Mobile editor/security fit a 390 px viewport and tools scrolling works; reduced motion disables comparison blinking.

The older `check-website-recovery.mjs` script rejects service prices already present in the published baseline's `llms.txt`. That check was written for the October recovery and is not a new PDF regression; this release does not change service pricing.

Indexing is not guaranteed by deployment or sitemap inclusion. Submit `https://www.registerbox.in/sitemap.xml` in the existing Google Search Console property after release; request inspection of selected canonical tool URLs as needed. No indexing submission is claimed by this release.

Signatures are visual. Secure redaction deliberately makes every page image-only and removes original text, fields, attachments and metadata. Visual text replacement and crop are not permanent removal. Standard AcroForms are supported; specialized XFA workflows are not certified. PDF permission restrictions rely on reader enforcement. Source documents and passwords are processed on the user's device.
