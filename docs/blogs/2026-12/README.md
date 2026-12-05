# RegisterBox search-demand blog release — 5 December 2026

13 guides are prepared: 11 new articles and substantive updates to the existing home-kitchen and LLP-versus-company guides. There are 52 editions in this release: English plus concise Hindi, Kannada and Tamil editions for each guide. The existing language switch, static locale routes, reciprocal hreflang, sitemap and JSON Feed include these editions. The total site catalogue now contains 36 English articles and 34 articles in each of Hindi, Kannada and Tamil (138 article pages). The pre-existing e-commerce and GST explainer guides remain English-only.

## Read the work

- Editable articles and internal-link definitions: `src/data/blog/search-demand-guides.ts`.
- Reviewable English Markdown: `content/blogs/2026-12/*.md`.
- Portable language bundles: `content/blogs/2026-12/articles.{en,hi,kn,ta}.json`.
- The local exported preview is `preview/blog-release/`. It has not been deployed.
- All 13 covers are distinct, generated with the built-in image_gen tool using existing RegisterBox illustrations as style references. Originals: `content/blogs/2026-12/images/`. Responsive 1200×800 and 640×427 WebP assets: `public/images/blog/`.
- Exact image prompts, source references and tool mode: `image-prompts.json` in this directory.
- Visual comparison sheet: `cover-contact-sheet.jpg` in this directory.

## Editorial and factual approach

The organisation author is RegisterBox. No CA, CS, lawyer or native-language professional review is claimed. The language editions are concise editorial translations: they retain the article's questions, key conditions, numerical claims, source references and help routes; the English edition contains more examples and explanatory detail.

Applied the imagegen skill, the India GST CA Filing Expert source hierarchy, the applicable service/article parts of Ecommerce AI Discovery, and the existing blog editorial policy and localization conventions. No commerce feed or Product markup was invented for articles.

Claims are tied to official Acts, rules, notifications, circulars, government FAQs and portal manuals. Sources, source IDs and verification date are recorded in `source-register.json`. The Karnataka September 2026 Gazette is an official-text reproduction hosted by a third party and is explicitly labelled on the article; the official Gazette archive and India Code are linked alongside it. This distinction is preserved in all translations.

Special checks covered the revised FSSAI turnover bands and ongoing annual-fee duties, Karnataka's September 2026 validity amendment, the interstate-services registration exemption, nil eligibility versus government dues, company filing-fee concession versus other costs, and the annual GST return thresholds and ordinary deadline. The relevant period and qualifications appear in the text. No claim of guaranteed approval, ranking, ChatGPT citation or indexed status is made.

HTTP link checks are stored separately from legal review. A 403, timeout or network failure is inconclusive and is not silently classified as a broken source. One incorrect GSTR-1 manual URL was corrected to the official creation-and-filing manual. An inaccessible CBIC HTML rule URL was replaced with the official rule-substitution notification PDF.

## Search and answer readiness

Each guide opens with a direct answer, uses question headings, has visible FAQs, descriptive title and description, related-guide links, contextual internal service links, an organisation byline, dated sources and a distinct illustration with alt text. The existing BlogPosting and BreadcrumbList schema, open-graph fields, self-canonical locale URLs, sitemap, language alternates, public JSON Feed and llms.txt are retained and regenerated. Refresh dates are separate from original publication dates for the two existing articles. No ranking or rich-result guarantee is implied.

## Source recovery and build boundary

The starting workspace contained an exported site and configuration but no source tree or package manifest. Existing source and translation support were recovered from the saved `desktop-workspace-redesign/registerbox` checkout. Frontend shared domain dependencies were restored for compilation. The existing workspace app.json and vercel.json were retained. SDK-compatible expo-sharing and expo-image-picker packages, already referenced by that app.json, were installed with Expo's installer to resolve the build configuration. No backend was deployed and no government application or return was filed.

The content changes were reapplied to the current GitHub main branch a5c0398 before publication. Existing newer app code, tools, answer-first blog layouts, pricing panels, metadata helpers and discovery generation were preserved. Repository package and application configuration were not replaced by the recovered checkout. The pre-existing authoring-workspace dist export was not replaced.

## Validation

- Lint and TypeScript checks.
- Static web export.
- Existing blog build check: all English and available Hindi pages, metadata, images, source IDs, prices and service actions.
- Existing regional build check: all 138 article pages across four languages, actual translated text, canonical, reciprocal hreflang and sitemap.
- Existing public-link check: public routes, in-page anchors, image assets, telephone links and sitemap.
- Cover uniqueness: distinct source keys and SHA-256 hashes for all 13 release images. Responsive covers are committed; full-resolution originals and the comparison sheet remain in the original authoring workspace.

The pre-existing public-link checker omitted the public `/tools` route family from its allowlist and falsely flagged existing tool sitemap entries. Its route classification now includes `/tools`; export, asset and link validation remain active.
