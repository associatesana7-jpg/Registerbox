# Photo Editor reference outputs

Captured on 7 December 2026 from https://jellykit.site/tools/photo-editor/ using an independently generated 256 × 192 opaque RGB colour chart. No customer photographs or private files were used.

`source.png` contains `(x, round(y / 191 * 255), (x + y) % 256, 255)` at each pixel. The PNG files in this directory are rendered results from that input, retained as independent regression fixtures. They are not copies of the reference application's code or media assets.

- `adjustments/original.png`: unchanged input.
- Other `adjustments/*.png`: the named adjustment at +50; all other adjustments zero; Original filter.
- `filters/*.png`: named filter at full strength; all manual adjustments zero.
- `geometry/square.png`: centred 1:1 crop (192 × 192).
- Rotation files: one 90° turn in the named direction.
- Flip files: one horizontal or vertical flip.
- `straighten.png`: +20°, with the reference's cover scaling and unchanged output dimensions.
- Perspective files: +30 on the named control, with unchanged output dimensions.
- Border and Polaroid files: default white frame at 4% of the shorter image dimension.

Tests compare decoded RGBA pixel values and output dimensions, rather than PNG compression bytes. These cases establish parity for the recorded settings and input; they do not establish equivalence for every possible image, layer composition or browser.
