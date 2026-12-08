# Photo Editor parity check — 7 December 2026

Reference: https://jellykit.site/tools/photo-editor/ . RegisterBox implementation: `/tools/photo-editor`.

The generic image form has been replaced with a dedicated editor: fitted canvas, tool rail, live inspector, undo/redo, crop handles, straightening and perspective, 13 adjustments, 12 filter presets, text, rectangles, ellipses, lines/arrows, brush/eraser, image layers, layer properties/order/visibility/locking, frames, project save/open and four export formats. Desktop and mobile have separate workspace layouts. Editing and encoding remain local.

## Evidence

- 36 PNG export cases were run through both interfaces using the same independently generated colour chart. All 36 matched decoded RGBA pixels and dimensions exactly after correcting perspective axes, straightening cover scaling, blur, grain and frame sizing. This includes the original, 13 adjustments at +50, 12 filters at full strength, and 10 geometry/frame cases.
- Independent reference fixtures are committed under `tests/fixtures/photo-editor-reference/`, including provenance and settings. `npm run test:photo-editor` tests the actual renderer and numerical pipeline against those fixtures.
- 14 native renderer/fixture checks pass. These also cover text/shapes/images, opacity, erasing brush paint without erasing the photo, transparent corners, rescaled export, project validation and non-destructive source handling.
- Ten browser scenarios pass: export formats, live adjustments and history, text/layer editing, six drawing tools, image-layer operations, crop, rotation/perspective, filters/frames, saved-project reopening, and mobile layout/export. PNG, JPEG, WebP and AVIF downloads were decoded again to inspect their output dimensions.
- Expo lint, TypeScript and web export pass. Existing image-engine (98) and PDF-tool (23) regression checks also pass.

The recorded fixtures establish parity for those settings and input. They do not establish equivalence for every possible image, layer composition or browser. Other image tools have not yet received this level of reference comparison. Editable project saves use RegisterBox's JSON format; exported raster files flatten layers.
