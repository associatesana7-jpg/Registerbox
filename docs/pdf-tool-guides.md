# PDF tool guides and genuine examples

Updated 7 December 2026. All 40 dedicated PDF/converter pages have a tool-specific definition, uses, step-by-step instructions, implementation explanation, output checks, limitations, privacy information, three focused FAQs, primary technical references and related-tool links. Each page retains one descriptive H1 and its permanent canonical URL. Content is statically rendered.

Each guide contains three distinct 1200×900 WebP images: source, processing settings and actual result, connected by responsive arrows. The centre image explains settings rather than pretending to measure processing speed. Source-to-result samples are fictional; no customer documents are used. Office/text source images are labelled data previews, not screenshots of an Office application. PDFs are rendered with PDF.js; workbook/Word/text result previews are read from the actual exported files. Sample input and output files can be downloaded.

Visual mode: actual processed examples, as allowed by the request. No generative image API or CLI fallback was used, and no image-generation prompt set was needed. This follows the imagegen skill's distinction between AI-created raster art and deterministic document/data visuals.

Sources and maintenance:

- `src/data/pdf-tool-guides.json`: individually authored content, matching visible FAQ and HowTo data.
- `src/data/pdf-example-results.json`: measured sizes, exact settings, output summaries and sample file names.
- `public/examples/pdf-tools/<tool-slug>/`: all 120 distinct gallery images plus actual source/result files.
- `scripts/write-pdf-guides.mjs`: authored source for the guide data.
- `scripts/build-pdf-examples.mjs`: real native PDF operations and rendered sample images.
- `scripts/prepare-pdf-converter-examples.mjs`: real PNG, XLSX, DOCX, PPTX, TXT, ODT and PDF fixtures.
- Browser converter runs produce `sample-result.<extension>` for all 12 modes. The OCR sample uses a tightly cropped, high-contrast ruled table. Its real first-sheet result is four rows by three columns, with expected item, quantity and amount values.
- `scripts/finish-pdf-converter-examples.mjs` and `scripts/refine-pdf-example-results.mjs`: render/read those actual downloads and refine accurate captions.
- `scripts/check-pdf-guide-content.mjs dist`: inspect static HTML, schemas, downloads, all 120 image hashes and representative actual outputs, including redaction, form values, encryption, OCR cells and pixel-identical lossless pages.

The existing SEO/URL check and public-link checker remain applicable. Sitemap entries receive the actual guide update date and three image locations. FAQ/HowTo/TechArticle markup matches the visible content; it does not promise a Google rich result, search ranking or an AI citation. Technical references describe the underlying libraries; the page's instructions and limits describe this implementation.

Tool switching now follows the dedicated destination URL so the heading, guide and controls stay together. Compatible converter inputs are carried to the destination. Inactive PDF screens unmount their controls and guide to avoid duplicate anchor IDs, hidden form fields and stale global event handlers. Studio explains that page edits should be exported before switching tools.
