# Image tools verification — 7 December 2026

The Images category contains 99 distinct workflow URLs: 97 new image workspaces and the two existing PDF/image conversion pages. The reference inventory is https://jellykit.site/images/ . Matching the inventory does not imply that every implementation or every optional Jellykit feature is identical.

## Verification

- All 97 new workspaces processed synthetic files in Chromium. Their 169 generated downloads were fetched as Blobs, checked for nonzero size and, for raster images, decoded again to inspect dimensions.
- Images to PDF produced a two-page PDF from two source images. PDF to images produced a PNG from a one-page synthetic PDF.
- Additional AVIF encode test produced a valid 120 × 80 image/avif file with the local WebAssembly codec.
- GIF creation produced a valid animated GIF; GIF extraction returned frame PNGs and timing JSON. Native engine tests also decode and verify GIF frames.
- Camera capture was exercised with a synthetic canvas MediaStream. A physical device camera was not used in this automated check. Actual access requires a supported browser, secure origin and permission.
- Mobile catalogue: 99 visible directory links, 390 px viewport and document width, working vertical scroll. Mobile editor: text layer added and exported, with no document overflow.
- Every URL exports HTML with one H1 and a canonical URL, and appears in sitemap.xml. Discovery lists are image-tool-urls.txt, image-tools.json and llms.txt.
- 98 image-engine tests and 23 existing PDF-tool regression tests pass. TypeScript, Expo lint and web export pass.

## Scope and limits

Processing stays in the browser; external asset URLs and active SVG content are rejected. Images are limited to 20 MB each, 24 megapixels, and 8,192 pixels per side; the common batch limit is 40 files/64 MB and 80 megapixels decoded. Individual tools impose smaller limits where appropriate. Lossy quality controls do not guarantee a reduction; compression keeps the original when an encoded candidate is larger. Metadata stripping removes supported metadata segments without recompressing pixels and preserves colour profiles. GIF-to-PNG converts the first frame; the separate frame extractor exports the animation frames. Solid-background removal is a colour/tolerance operation, not semantic subject extraction. Colour-vision simulations are approximations. Raster exports flatten image content.

## Catalogue

| Tool | URL | Browser output |
|---|---|---|
| Photo Editor | /tools/photo-editor | image/png |
| Screenshot Studio | /tools/screenshot-studio | image/png |
| Image Compressor | /tools/image-compressor | image/png |
| Image Converter | /tools/image-converter | image/png |
| Image Resizer | /tools/image-resizer | image/png |
| Image Cropper | /tools/image-cropper | image/png |
| Image Rotator | /tools/image-rotator | image/png |
| Image Metadata | /tools/image-metadata | application/json |
| Remove Image Metadata | /tools/remove-image-metadata | image/png |
| Image Optimizer | /tools/image-optimizer | image/png |
| Batch Resize | /tools/batch-image-resize | image/png |
| Batch Converter | /tools/batch-image-converter | image/png |
| Batch Compressor | /tools/batch-image-compressor | image/png |
| Blur and Redact | /tools/image-blur-redact | image/png |
| Pixelate Selected Area | /tools/image-region-pixelate | image/png |
| Image Splitter | /tools/image-splitter | image/png |
| Image Combiner | /tools/image-combiner | image/png |
| Contact Sheet | /tools/image-contact-sheet | image/png |
| Color Extractor | /tools/image-color-extractor | image/png, text/css |
| Palette from Image | /tools/image-palette | image/png, text/css |
| Image Dimensions | /tools/image-dimensions | application/json |
| Image Compare | /tools/image-compare | image/png |
| Image Watermark | /tools/image-watermark | image/png |
| Image Filters | /tools/image-filters | image/png |
| Image Effects | /tools/image-effects | image/png |
| Grayscale Image | /tools/grayscale-image | image/png |
| Sepia Filter | /tools/sepia-image | image/png |
| Invert Colors | /tools/invert-image-colors | image/png |
| Duotone Effect | /tools/duotone-image | image/png |
| Posterize Image | /tools/posterize-image | image/png |
| Black and White Threshold | /tools/threshold-image | image/png |
| Emboss Effect | /tools/emboss-image | image/png |
| Edge Detection | /tools/image-edge-detection | image/png |
| Photo to Pencil Sketch | /tools/photo-pencil-sketch | image/png |
| Halftone Generator | /tools/image-halftone | image/png |
| Pixelate Image | /tools/pixelate-image | image/png |
| Colorize Image | /tools/colorize-image | image/png |
| Vignette | /tools/image-vignette | image/png |
| Film Grain | /tools/image-film-grain | image/png |
| Blur Image | /tools/blur-image | image/png |
| Sharpen Image | /tools/sharpen-image | image/png |
| Gamma Correction | /tools/image-gamma | image/png |
| Hue Shift | /tools/image-hue-shift | image/png |
| Solarize | /tools/solarize-image | image/png |
| Color Blindness Check | /tools/image-color-blindness-check | image/png |
| Image Viewer | /tools/image-viewer | image/png |
| Rotate, Flip and Crop Batch | /tools/batch-image-transform | image/png |
| Image Flipper | /tools/image-flipper | image/png |
| Batch Rotate | /tools/batch-image-rotate | image/png |
| Batch Crop to Ratio | /tools/batch-image-crop | image/png |
| Add Border and Frame | /tools/image-border-frame | image/png |
| Rounded Corners | /tools/image-rounded-corners | image/png |
| Circle Crop | /tools/image-circle-crop | image/png |
| Stitch Screenshots Vertically | /tools/stitch-screenshots | image/png |
| Stitch Images Side by Side | /tools/stitch-images-side-by-side | image/png |
| Browser Mockup | /tools/image-browser-mockup | image/png |
| macOS Window Frame | /tools/image-macos-frame | image/png |
| Windows Window Frame | /tools/image-windows-frame | image/png |
| Phone Mockup | /tools/image-phone-mockup | image/png |
| Laptop Mockup | /tools/image-laptop-mockup | image/png |
| JPG to PNG | /tools/jpg-to-png | image/png |
| PNG to JPG | /tools/png-to-jpg | image/jpeg |
| JPG to WebP | /tools/jpg-to-webp | image/webp |
| PNG to WebP | /tools/png-to-webp | image/webp |
| WebP to JPG | /tools/webp-to-jpg | image/jpeg |
| WebP to PNG | /tools/webp-to-png | image/png |
| AVIF to JPG | /tools/avif-to-jpg | image/jpeg |
| AVIF to PNG | /tools/avif-to-png | image/png |
| BMP to PNG | /tools/bmp-to-png | image/png |
| GIF to PNG | /tools/gif-to-png | image/png |
| GIF Maker | /tools/image-gif-maker | image/gif |
| Favicon Generator | /tools/image-favicon-generator | application/manifest+json, image/png, image/x-icon |
| Letter and Emoji Favicon | /tools/letter-emoji-favicon | application/manifest+json, image/png, image/x-icon |
| Image to ICO | /tools/image-to-ico | image/png, image/x-icon |
| App Icon Generator | /tools/app-icon-generator | application/json, image/png, text/plain |
| Remove Solid Background | /tools/remove-solid-image-background | image/png |
| Remove White Background | /tools/remove-white-image-background | image/png |
| Signature Extractor | /tools/image-signature-extractor | image/png |
| Green Screen Remover | /tools/image-green-screen | image/png |
| Meme Generator | /tools/image-meme-generator | image/png |
| Add Caption to Image | /tools/image-caption | image/png |
| Add Text to Image | /tools/image-add-text | image/png |
| Image to ASCII Art | /tools/image-ascii-art | text/plain |
| Sprite Sheet Generator | /tools/image-sprite-sheet | application/json, image/png, text/css |
| Placeholder Image Generator | /tools/placeholder-image-generator | image/png |
| Image to Base64 | /tools/image-to-base64 | text/plain |
| Batch Image Processor | /tools/batch-image-processor | image/png |
| Images to PDF | /tools/images-to-pdf | application/pdf |
| PDF to Images | /tools/pdf-to-images | image/png |
| Extract PDF Images | /tools/extract-pdf-images | image/png |
| SVG to PNG | /tools/svg-to-png | image/png |
| Color Blindness Simulator | /tools/image-color-blindness-simulator | image/png |
| Background Generator | /tools/image-background-generator | image/png |
| Mesh Gradient Generator | /tools/mesh-gradient-generator | image/png |
| Pattern Generator | /tools/image-pattern-generator | image/png |
| Noise Texture Generator | /tools/noise-texture-generator | image/png |
| CSS Pattern Generator | /tools/css-pattern-generator | text/css |
| GIF Frame Extractor | /tools/gif-frame-extractor | application/json, image/png |
| Webcam Photo | /tools/webcam-photo | image/png |
