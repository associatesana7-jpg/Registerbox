# Screenshot Studio comparison — 8 December 2026

RegisterBox now uses a dedicated screenshot editor at `/tools/screenshot-studio`, replacing the generic image workflow. Photo Editor is the preceding completed tool; this audit does not certify the remaining image tools.

## Behaviour implemented

- Six frames: none, macOS, Windows, browser, phone and laptop; light/dark themes and address/title text.
- Six gradient presets, editable end colours and angle, solid colours, blurred background and transparency.
- Padding, corner radius, shadow, six canvas aspect choices, rotation and two-axis perspective.
- A fitted source editing view for arrows, text, boxes, highlights, opaque redaction and pixelation; annotation selection, move/resize/rotation, visibility, locking, ordering, duplication and deletion.
- Undo/redo, drag-and-drop and paste, PNG/JPEG/WebP/AVIF export, adjustable dimensions and quality, JPEG matte and PNG clipboard copy.
- Mobile tool rail, independently scrolling controls, readable instructions and local processing.

## Evidence

The reference received only the synthetic chart committed in `tests/fixtures/photo-editor-reference/source.png`. The 36 design cases exported through both actual Chromium interfaces have identical dimensions and decoded RGBA pixels: initial design, six gradients, background modes, every frame/theme combination, radius/padding/shadow changes, all fixed aspect ratios, rotation and perspective.

Recorded reference files and provenance live in `tests/fixtures/screenshot-studio-reference`. Browser comparison results are in `output/screenshot-studio/browser-comparison.json`. PNG compressed bytes need not match. Native canvas tests use a different rasteriser, so they test source preservation, transformations, formats and redaction correctness rather than requiring GPU rasterisation equivalence.

All 120 image-engine, Screenshot Studio and Photo Editor checks pass. Mobile browser checks cover inspector scrolling, no horizontal page overflow, annotation undo/redo, the export dialog and local AVIF encoding.

## Deliberate difference

Redaction remains fully opaque regardless of an imported layer's opacity. A blurred backdrop is built from the redacted/pixelated source so it cannot reveal detail hidden in the foreground. The untouched source file is not modified. Raster exports flatten visible content; users should keep originals private and review downloads.

## Scope

Pixel equivalence applies to the recorded settings and Chromium environment, not all possible images, settings, fonts or browser rasterisers. All six annotation cases were also compared: text, box, highlight, redaction and pixelation are pixel-identical; the arrow differs by one channel level (1/255) in eight RGBA channels at its antialiased edge. Thus 41 of 42 captured cases are exactly equal. The complete metrics are committed in `docs/screenshot-studio-browser-comparison-2026-12-08.json`.
