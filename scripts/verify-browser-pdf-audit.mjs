import assert from "node:assert/strict";
import { unzipSync } from "fflate";
import { readFileSync, writeFileSync } from "node:fs";
import { createCanvas, DOMMatrix, ImageData, Path2D } from "@napi-rs/canvas";
Object.assign(globalThis, { DOMMatrix, ImageData, Path2D });
globalThis.pdfjsWorker = await import("pdfjs-dist/build/pdf.worker.mjs");
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
const root = new URL("../output/pdf-audit/", import.meta.url);
async function inspect(name, suppliedBytes) {
  const task = pdfjs.getDocument({
    data: new Uint8Array(suppliedBytes || readFileSync(new URL(name, root))),
  });
  try {
    const pdf = await task.promise;
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const p = await pdf.getPage(i),
        text = await p.getTextContent(),
        v = p.getViewport({ scale: 1 });
      pages.push({
        text: text.items
          .filter((x) => "str" in x)
          .map((x) => x.str)
          .join(" "),
        height: v.height,
        footer: text.items
          .filter((x) => "str" in x && /^\d+ \/ \d+$/.test(x.str))
          .map((x) => ({
            str: x.str,
            position: v.convertToViewportPoint(x.transform[4], x.transform[5]),
          })),
      });
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
const results = [];
for (const file of ["browser-reverse.pdf", "jelly-reversed.pdf"]) {
  const p = await inspect(file);
  assert.equal(p.length, 4);
  assert.deepEqual(
    p.map((x) => x.text.match(/A_PAGE_\d/)?.[0]),
    ["A_PAGE_4", "A_PAGE_3", "A_PAGE_2", "A_PAGE_1"],
  );
  results.push({ file, status: "PASS", pageOrder: "A4 A3 A2 A1" });
}
const numbered = await inspect("browser-number.pdf");
assert.equal(numbered.length, 4);
numbered.forEach((p, i) => {
  assert.equal(p.footer[0]?.str, `${i + 1} / 4`);
  assert.ok(Math.abs(p.footer[0].position[1] - (p.height - 18)) < 0.1);
});
results.push({
  file: "browser-number.pdf",
  status: "PASS",
  evidence: "Four visible footers, including rotated and cropped pages.",
});
const compressed = await inspect("browser-compress.pdf");
assert.equal(compressed.length, 4);
compressed.forEach((p, i) =>
  assert.match(p.text, new RegExp(`A_PAGE_${i + 1}`)),
);
results.push({
  file: "browser-compress.pdf",
  status: "PASS",
  evidence: "Selectable text retained; original-size fallback.",
});
const scanned = await inspect("browser-compressed-scan.pdf");
assert.equal(scanned.length, 1);
assert.equal(scanned[0].text.trim(), "");
results.push({
  file: "browser-compressed-scan.pdf",
  status: "PASS",
  inputBytes: readFileSync(new URL("scanned.pdf", root)).length,
  outputBytes: readFileSync(new URL("browser-compressed-scan.pdf", root))
    .length,
});
const deleted = await inspect("browser-delete.pdf");
assert.deepEqual(
  deleted.map((p) => p.text.match(/A_PAGE_\d/)?.[0]),
  ["A_PAGE_1", "A_PAGE_3", "A_PAGE_4"],
);
results.push({
  file: "browser-delete.pdf",
  status: "PASS",
  evidence: "Only A2 deleted; A1, A3, A4 retained.",
});
const split = unzipSync(readFileSync(new URL("browser-split.zip", root)));
assert.equal(Object.keys(split).length, 4);
for (let i = 1; i <= 4; i++) {
  const pages = await inspect(`page-${i}.pdf`, split[`page-${i}.pdf`]);
  assert.equal(pages.length, 1);
  assert.match(pages[0].text, new RegExp(`A_PAGE_${i}`));
}
results.push({
  file: "browser-split.zip",
  status: "PASS",
  evidence: "Four valid PDFs, one labelled source page each.",
});
// Render the scanned original and download side by side for visual inspection.
const comparison = createCanvas(1190, 805),
  ctx = comparison.getContext("2d");
ctx.fillStyle = "white";
ctx.fillRect(0, 0, 1190, 805);
ctx.fillStyle = "#163559";
ctx.font = "18px sans-serif";
ctx.fillText("Original scan", 20, 25);
ctx.fillText("RegisterBox compressed download", 615, 25);
for (const [i, file] of [
  "scanned.pdf",
  "browser-compressed-scan.pdf",
].entries()) {
  const task = pdfjs.getDocument({
    data: new Uint8Array(readFileSync(new URL(file, root))),
  });
  try {
    const pdf = await task.promise,
      p = await pdf.getPage(1),
      v = p.getViewport({ scale: 1 }),
      canvas = createCanvas(Math.ceil(v.width), Math.ceil(v.height));
    await p.render({
      canvas,
      canvasContext: canvas.getContext("2d"),
      viewport: v,
    }).promise;
    ctx.drawImage(canvas, i * 595, 40);
  } finally {
    await task.destroy();
  }
}
writeFileSync(
  new URL("scan-comparison.png", root),
  comparison.toBuffer("image/png"),
);
writeFileSync(
  new URL("browser-results.json", root),
  JSON.stringify(results, null, 2),
);
console.log(JSON.stringify(results, null, 2));
