# PDF tools: Jellykit comparison and RegisterBox result audit

Reviewed: 5 December 2026. RegisterBox target: local preview at http://127.0.0.1:8091/tools. Changes are local, not deployed.

## Verdict

RegisterBox's basic page workflows return the expected results on the generated samples after the corrections below. It does **not** yet match Jellykit's full PDF Studio or PDF tool collection. Matching the dashboard and drop chooser does not establish feature or output parity.

## Jellykit comparison

The reference was checked through its live browser interface with generated PDFs, as well as its [PDF catalog](https://jellykit.site/pdf/), [PDF Studio](https://jellykit.site/tools/pdf-studio/), [Split PDF](https://jellykit.site/tools/pdf-split/) and [Compress PDF](https://jellykit.site/tools/pdf-compress/) pages. Only synthetic documents were used.

| Workflow | Jellykit reference | RegisterBox assessment |
|---|---|---|
| Drop and choose a tool | File detection followed by available actions | Similar interaction; file details, view and tool choices work without a second selection |
| Page organisation | Visual pages, drag ordering, bulk actions, add documents/images | Follow-up implemented: real source thumbnails, larger previews, drag ordering and arrow controls. Preview rotation and download order were verified. Stamp/crop changes are still applied at export; selecting new files replaces rather than appends documents |
| Reverse | Reverses the page order before export | Corrected and verified against Jellykit's actual downloaded output |
| Split | Pick/remove, ranges, every page and groups of N | Partial: selected pages can become individual PDFs in a ZIP; range expressions and grouped output are absent |
| Compress | Separate structure optimisation and image reduction controls | Partial: image-based reduction with quality control and safe fallback; no dedicated lossless optimisation mode |
| Watermark and page numbering | Additional placement/format options | Basic fixed text/footer options; narrower control set |
| Annotate and sign | Studio editing and annotation/signing controls | Not implemented. Current Studio is a page organiser, not a full document editor |
| Form flattening | Makes existing values permanent | Generated AcroForm test passes. There is no form-filling interface; flatten operates on the full source document as disclosed |
| Protect/unlock, secure redaction, advanced inspection | Listed in the reference collection | Not implemented or advertised as available in RegisterBox |

The reference's reverse export was downloaded and independently parsed: both products produced A4, A3, A2, A1 for the same labelled PDF. Jellykit's structure-compression attempt showed a save error for the mixed rotated/cropped sample in this test browser. This observation does not establish that its compression fails generally. No successful Jellykit compression benchmark is claimed.

## Result checks

Generated fixtures contain labelled selectable text, a 90-degree rotated page, a non-default CropBox, a second document, an AcroForm text value and a scanned invoice-style image. No confidential customer documents were used.

- 12 scenario checks passed after corrections: merge; reorder/duplicate/rotate; split/extract; delete; watermark; visible numbering; crop; metadata removal; flatten; reverse; compact text compression fallback; scanned compression.
- 9 PDF workspace/reordering tests passed (6 existing workspace tests and 3 follow-up ordering tests).
- Six RegisterBox browser downloads were independently opened and parsed: Reverse PDF, numbered PDF, compact text PDF, compressed scan, deleted-page PDF and split ZIP. The ZIP contained four valid single-page PDFs in the expected order.
- The scan was rendered alongside the original and visually inspected. Its labels and amounts remain readable at the inspected size. Browser output: 155,444 bytes to 89,531 bytes, a 42.4% reduction.
- The compact text sample stayed at 2,094 bytes, with selectable text preserved. Before the correction, rasterisation had enlarged this test to approximately 62 KB and removed its text layer.
- Numbered footer coordinates were checked against the displayed page dimensions, including rotated and cropped pages.
- Desktop/mobile scroll, absence of horizontal overflow, direct tool links and the drop-to-Split handoff were checked. The final direct-link run recorded no page errors.
- Lint, TypeScript and static web export passed.

## Corrections made during this audit

1. Reverse now actually reverses the default output. Its workspace shows that order before export; creating the PDF does not reverse it a second time.
2. Page numbering uses the visible CropBox and accounts for page rotation, preventing hidden or sideways footer placement.
3. Compression compares raster output with the prepared document. If rasterisation would enlarge it, the tool retains the original or edited non-rasterised version and explains the result. A smaller raster copy is explicitly labelled as image-only.
4. Direct workflow query links hydrate consistently with static HTML, removing the first-load rendering mismatch found during browser verification.

## Remaining priorities

1. Extend the real source/rotation previews to show watermark, numbering and crop edits before export.
2. Tool-specific controls for bulk rotate, duplicate, delete and append/merge; make selection intent unmistakable.
3. Split ranges, groups of N and output grouping.
4. A dedicated lossless compression option with measured size feedback.
5. Document editing, annotation, visual signatures and form filling before describing the experience as equivalent to the reference editor.

## Evidence and repeatability

- `node scripts/audit-pdf-tools.mjs` regenerates synthetic fixtures and checks supported engine results. It exits unsuccessfully when a checked scenario fails.
- `npm run test:pdf-tools` runs the existing workspace tests.
- `node scripts/verify-browser-pdf-audit.mjs` verifies the saved browser downloads; it requires those downloads in `output/pdf-audit/` first.
- Generated artifacts: `output/pdf-audit/results-before.json`, `results.json`, `browser-results.json`, PDFs/ZIP and `scan-comparison.png`. They are local audit output, excluded from Git.
- Native rendering uses the project's canvas/PDF.js test environment. It emitted standard-font fallback warnings; these checks do not certify every font, script, complex form or arbitrary PDF. Compression quality varies by input and its image-only mode intentionally removes text/interactivity.

This is a sample-based functional assessment, not a claim that every PDF or every Jellykit feature has been tested.

## Follow-up: requested editor and advanced tools

The missing-feature and remaining-priority tables above describe the initial audit. The following implementation supersedes their editor, range splitting, lossless compression, password, redaction and inspection gaps.

| Requested workflow | Implemented outcome | Validation |
| --- | --- | --- |
| Editor | Positioned text/images, visual replacement, shapes, drawing, highlights, underlines, native comments, visual typed/drawn/uploaded signatures, undo/redo, object move/resize | Engine tests and browser editor download parsed for added text, signature and comment |
| Forms | Standard AcroForm text, checkbox, dropdown, list and radio values; read-only preservation; optional flatten | Browser download reopened and all edited values verified |
| Range/group splitting | Individual pages, one selected sequence, semicolon-separated range groups, every N pages | Browser ZIP contained exactly pages 1,2 and 3,5,6 in two valid PDFs |
| Lossless compression | Same-origin QPDF worker optimizes object/Flate streams without rasterizing; retains original when unencrypted output would grow | Download preserved every page's selectable text and identical rendered pixels; output did not grow |
| Protection/unlocking | AES-256 opening/owner passwords, password changes and reader print/copy/edit permission flags | Browser-created protected PDF rejected wrong password, required correct password, exposed expected print/copy flags; unlocked copy retained text |
| Permanent redaction | Manual boxes or selectable-text search; all pages rendered into a fresh image-only document with burned redactions | Engine black-pixel check; browser output had no text layer, original forms, attachments or author metadata |
| Comparison | Side-by-side, overlay, difference and opt-in blink; per-page visual/text report, missing-page flags | Identical/changed/missing engine tests; browser changed sample reported 3.86% changed pixels and text changes; reduced-motion setting stopped blink |
| Layouts | Booklet imposition with blank padding, left/right binding, signatures; 2/4/6/9/16-up layouts | Six-page browser booklet produced correct four imposed faces; engine verified all N-up modes |
| Inspection | Page boxes/rotation/text/annotations, fonts/images, forms, metadata/XMP, attachments and JSON report; metadata edit/export | Native report validated fields and exact attachment bytes; browser metadata export preserved edited author |

`npm run test:pdf-tools` now passes 23 checks, including 14 expanded-feature checks. `node scripts/verify-browser-pdf-expanded.mjs` independently validates nine result categories from saved browser downloads in `output/pdf-expanded/`. These generated customer-free artifacts remain local and are excluded from Git. Lint, TypeScript and static web export passed.

The final browser pass verified encrypted-file detection and handoff from the tools dashboard to Unlock, followed by a successful unlocked result. At a 390×844 viewport, editor and security pages had no horizontal overflow and a real wheel gesture scrolled the tools container. The mobile editor screenshot was visually checked. This pass recorded no page errors. A separate browser check confirmed that editing a field after export removes the stale download.

Reference behavior was checked against Jellykit's PDF collection and its editor, redact, protect, compare, booklet and inspector pages: [collection](https://jellykit.site/pdf/), [editor](https://jellykit.site/tools/pdf-editor/), [redact](https://jellykit.site/tools/pdf-redact/), [protect](https://jellykit.site/tools/pdf-protect/), [compare](https://jellykit.site/tools/pdf-compare/), [booklet](https://jellykit.site/tools/pdf-booklet/), [inspector](https://jellykit.site/tools/pdf-inspector/). This verifies the requested workflow categories and selected reference outcomes; it does not establish parity with all 61 reference tools or every arbitrary PDF.

Limits are explicit in the interface: 25 MB combined input; editing/layout/comparison up to 100 pages. Visual replacement covers content without securely removing the original; permanent redaction rebuilds every page, removing selectable text and interactivity. Signatures are visual and provide no certificate-based identity verification. Standard AcroForms are supported; specialized XFA forms are not certified. PDF permission flags depend on reader enforcement. Files and passwords stay in local processing workers; analytics bootstrap excludes tools pages and the tools shell masks existing session recording.

## Follow-up: real page previews and reordering

Implemented after the audit at the user's request: lazy PDF.js thumbnails, an enlarged page dialog, native desktop drag-to-reorder, and retained keyboard/mobile arrow controls. Rendering shares one worker per file selection and limits concurrent jobs to two. Cancellation and disposal release old document sessions when files change. A real drag moved A1 after A3; the downloaded PDF was parsed and confirmed as A2, A3, A1, A4. Rotation, duplication, modal closing and mobile layout were checked in the browser.
