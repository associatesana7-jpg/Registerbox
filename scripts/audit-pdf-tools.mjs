// Repeatable PDF result audit using generated, non-sensitive documents.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { createCanvas, DOMMatrix, ImageData, Path2D } from "@napi-rs/canvas";
const outDir = new URL("../output/pdf-audit/", import.meta.url);
mkdirSync(outDir, { recursive: true });
Object.assign(globalThis, { DOMMatrix, ImageData, Path2D });
globalThis.document = {
  createElement(tag) {
    assert.equal(tag, "canvas");
    const c = createCanvas(1, 1);
    c.toBlob = (callback, _mime, quality) =>
      c
        .encode("jpeg", Math.round(quality * 100))
        .then((b) => callback(new Blob([b])));
    return c;
  },
};
globalThis.pdfjsWorker = await import("pdfjs-dist/build/pdf.worker.mjs");
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
const require = createRequire(import.meta.url);
const code = ts
  .transpileModule(
    readFileSync(
      new URL("../src/lib/pdf-workspace.ts", import.meta.url),
      "utf8",
    ),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
      },
    },
  )
  .outputText.replace(
    /import\("([^\"]+)"\)/g,
    (_, name) =>
      `import(${JSON.stringify(pathToFileURL(require.resolve(name.startsWith("pdf-lib") ? "pdf-lib" : name)).href)})`,
  );
const engine = await import(
  `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`
);
async function save(doc, name) {
  const bytes = await doc.save();
  writeFileSync(new URL(name, outDir), bytes);
  return new File([bytes], name, { type: "application/pdf" });
}
async function sample(prefix, count) {
  const d = await PDFDocument.create();
  d.setAuthor("Audit Author");
  d.setTitle("Audit test only");
  const font = await d.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < count; i++) {
    const p = d.addPage([595, 842]);
    p.drawRectangle({
      x: 35,
      y: 710,
      width: 525,
      height: 80,
      color: rgb(0.9, 0.95, 1),
    });
    p.drawText(`${prefix}_PAGE_${i + 1}`, { x: 50, y: 750, size: 25, font });
    p.drawText("Invoice example - Amount 1234.50 INR", {
      x: 50,
      y: 650,
      size: 14,
      font,
    });
    p.drawLine({
      start: { x: 50, y: 620 },
      end: { x: 540, y: 620 },
      color: rgb(0.1, 0.3, 0.7),
      thickness: 2,
    });
  }
  return d;
}
const aDoc = await sample("A", 4);
aDoc.getPage(2).setRotation(degrees(90));
aDoc.getPage(3).setCropBox(30, 80, 535, 700);
const a = await save(aDoc, "text-mixed.pdf");
const b = await save(await sample("B", 2), "second.pdf");
const formDoc = await sample("FORM", 1);
const field = formDoc.getForm().createTextField("customer");
field.setText("ASHA AUDIT");
field.addToPage(formDoc.getPage(0), { x: 50, y: 500, width: 250, height: 40 });
const form = await save(formDoc, "form.pdf");
const scanCanvas = createCanvas(1400, 1800),
  ctx = scanCanvas.getContext("2d");
ctx.fillStyle = "#fff";
ctx.fillRect(0, 0, 1400, 1800);
ctx.fillStyle = "#163559";
ctx.font = "40px sans-serif";
ctx.fillText("Scanned invoice - generated example", 80, 140);
ctx.font = "25px sans-serif";
for (let i = 0; i < 35; i++) {
  ctx.fillText(
    `Line ${i + 1}    Item ${i + 1}    INR ${i * 100 + 125}.50`,
    80,
    220 + i * 40,
  );
  ctx.fillRect(80, 240 + i * 40, 1200, 1);
}
const sd = await PDFDocument.create();
const image = await sd.embedPng(scanCanvas.toBuffer("image/png"));
sd.addPage([595, 765]).drawImage(image, {
  x: 0,
  y: 0,
  width: 595,
  height: 765,
});
const scan = await save(sd, "scanned.pdf");
const results = [];
const choice = (source, page, rotation = 0) => ({ source, page, rotation });
const all = [0, 1, 2, 3].map((page) => choice(0, page));
async function inspect(bytes, render = false) {
  const task = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    standardFontDataUrl: pathToFileURL(
      require
        .resolve("pdfjs-dist/package.json")
        .replace("package.json", "standard_fonts/"),
    ).href,
  });
  try {
    const pdf = await task.promise;
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const p = await pdf.getPage(i),
        text = await p.getTextContent();
      let hash = "";
      if (render) {
        const v = p.getViewport({ scale: 0.7 }),
          c = createCanvas(Math.ceil(v.width), Math.ceil(v.height));
        await p.render({
          canvas: c,
          canvasContext: c.getContext("2d"),
          viewport: v,
          background: "white",
        }).promise;
        hash = createHash("sha256")
          .update(c.toBuffer("image/png"))
          .digest("hex");
      }
      pages.push({
        viewport: p.getViewport({ scale: 1 }),
        positions: text.items
          .filter((x) => "str" in x)
          .map((x) => ({
            str: x.str,
            point: p
              .getViewport({ scale: 1 })
              .convertToViewportPoint(x.transform[4], x.transform[5]),
          })),
        text: text.items
          .filter((x) => "str" in x)
          .map((x) => x.str)
          .join(" "),
        hash,
      });
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
async function check(name, fn) {
  try {
    const evidence = await fn();
    results.push({ name, status: "PASS", evidence });
  } catch (e) {
    results.push({ name, status: "GAP", evidence: e.message });
  }
}
const source = await inspect(await a.arrayBuffer(), true);
await check("Merge: correct pages and selectable text", async () => {
  const bytes = await engine.buildPdf(
    [a, b],
    [choice(1, 1), choice(0, 0), choice(0, 2)],
    "merge",
  );
  writeFileSync(new URL("merged.pdf", outDir), bytes);
  const p = await inspect(bytes);
  assert.equal(p.length, 3);
  assert.match(p[0].text, /B_PAGE_2/);
  assert.match(p[1].text, /A_PAGE_1/);
  assert.match(p[2].text, /A_PAGE_3/);
  return "B2, A1, A3 preserved with text.";
});
await check(
  "Reorder, duplicate, extract and rotate: rendered appearance",
  async () => {
    const bytes = await engine.buildPdf(
      [a],
      [choice(0, 1), choice(0, 0), choice(0, 1)],
      "organise",
    );
    const p = await inspect(bytes, true);
    assert.deepEqual(
      p.map((p) => p.hash),
      [source[1].hash, source[0].hash, source[1].hash],
    );
    const rotated = await PDFDocument.load(
      await engine.buildPdf([a], [choice(0, 2, 90)], "rotate"),
    );
    assert.equal(rotated.getPage(0).getRotation().angle, 180);
    return "Page order and duplicates match source pixels; rotation is additive.";
  },
);
await check(
  "Split/extract: one selected page and selectable text",
  async () => {
    for (const i of [0, 2, 3]) {
      const bytes = await engine.buildPdf([a], [choice(0, i)], "extract");
      const p = await inspect(bytes, true);
      assert.equal(p.length, 1);
      assert.equal(p[0].hash, source[i].hash);
    }
    return "Ordinary, rotated and cropped pages retain appearance.";
  },
);
await check("Delete: removed page does not appear in output", async () => {
  const bytes = await engine.buildPdf(
    [a],
    [choice(0, 0), choice(0, 2), choice(0, 3)],
    "delete",
  );
  const pages = await inspect(bytes, true);
  assert.equal(pages.length, 3);
  assert.deepEqual(
    pages.map((page) => page.hash),
    [source[0].hash, source[2].hash, source[3].hash],
  );
  assert.ok(pages.every((page) => !page.text.includes("A_PAGE_2")));
  return "Page A2 is absent; all retained pages keep their appearance.";
});
await check("Watermark: visible and extractable", async () => {
  const bytes = await engine.buildPdf(
    [a],
    [choice(0, 0)],
    "watermark",
    "AUDIT DRAFT",
  );
  writeFileSync(new URL("watermarked.pdf", outDir), bytes);
  const p = await inspect(bytes, true);
  assert.match(p[0].text, /AUDIT DRAFT/);
  assert.notEqual(p[0].hash, source[0].hash);
  return "Watermark is present in text and rendered pixels.";
});
await check("Page numbers: visible on ordinary and cropped pages", async () => {
  const bytes = await engine.buildPdf([a], all, "number");
  writeFileSync(new URL("numbered.pdf", outDir), bytes);
  const p = await inspect(bytes, true);
  assert.match(p[0].text, /1 \/ 4/);
  assert.notEqual(p[0].hash, source[0].hash);
  assert.notEqual(
    p[3].hash,
    source[3].hash,
    "Footer is outside the visible CropBox on page 4; the rendered page is unchanged.",
  );
  for (let i = 0; i < p.length; i++) {
    const footer = p[i].positions.find((x) => x.str === `${i + 1} / 4`);
    assert.ok(footer, `Missing footer ${i + 1}`);
    assert.ok(
      Math.abs(footer.point[0] - 24) < 0.1,
      `Footer x on page ${i + 1}`,
    );
    assert.ok(
      Math.abs(footer.point[1] - (p[i].viewport.height - 18)) < 0.1,
      `Footer y on page ${i + 1}`,
    );
  }
  return "All numbered footers are visible.";
});
await check("Crop: visible bounds, no secure-redaction claim", async () => {
  const bytes = await engine.buildPdf([a], [choice(0, 0)], "crop", "", 25);
  const d = await PDFDocument.load(bytes);
  assert.deepEqual(d.getPage(0).getCropBox(), {
    x: 25,
    y: 25,
    width: 545,
    height: 792,
  });
  assert.match((await inspect(bytes))[0].text, /A_PAGE_1/);
  return "25-point edge trim is correct; hidden source text still exists as disclosed.";
});
await check("Metadata: document identity removed", async () => {
  const bytes = await engine.buildPdf([a], all, "metadata");
  const d = await PDFDocument.load(bytes, { updateMetadata: false });
  assert.equal(d.getAuthor(), "");
  assert.equal(d.getTitle(), "");
  assert.equal(d.getCreationDate(), undefined);
  return "Author, title and dates cleared.";
});
await check("Flatten: form value visible and no editable fields", async () => {
  const bytes = await engine.buildPdf([form], [choice(0, 0)], "flatten");
  writeFileSync(new URL("flattened.pdf", outDir), bytes);
  const d = await PDFDocument.load(bytes);
  assert.equal(d.getForm().getFields().length, 0);
  const before = await inspect(await form.arrayBuffer(), true),
    after = await inspect(bytes, true);
  assert.equal(after[0].hash, before[0].hash);
  assert.match(after[0].text, /ASHA AUDIT/);
  return "The form value remains visible with identical rendered appearance.";
});
await check("Reverse tool: default action produces reverse order", async () => {
  const bytes = await engine.buildPdf([a], all, "reverse");
  const p = await inspect(bytes);
  assert.match(
    p[0].text,
    /A_PAGE_4/,
    "Choosing Reverse and creating a PDF keeps the original order unless Reverse order is separately clicked.",
  );
  return "Reversed.";
});
for (const file of [a, scan])
  await check(
    `Compression reduces size or preserves original: ${file.name}`,
    async () => {
      const choices = file === a ? all : [choice(0, 0)];
      const compressed = await engine.compressPdf(
        [file],
        choices,
        0.65,
        () => {},
      );
      const bytes = compressed.bytes;
      writeFileSync(new URL(`compressed-${file.name}`, outDir), bytes);
      const p = await inspect(bytes, true);
      assert.equal(p.length, choices.length);
      const evidence = {
        inputBytes: file.size,
        outputBytes: bytes.byteLength,
        changePercent: Math.round((bytes.byteLength / file.size - 1) * 100),
        textLayer: p.some((x) => x.text.trim()),
        rasterized: compressed.rasterized,
        message: compressed.message,
      };
      assert.ok(bytes.byteLength <= file.size, JSON.stringify(evidence));
      if (file === a) {
        assert.equal(compressed.rasterized, false);
        assert.deepEqual(
          new Uint8Array(bytes),
          new Uint8Array(await file.arrayBuffer()),
        );
      }
      return evidence;
    },
  );
writeFileSync(
  new URL("results.json", outDir),
  JSON.stringify(
    {
      date: "2026-12-05",
      scope: "Generated examples, not a guarantee for arbitrary PDFs",
      results,
    },
    null,
    2,
  ),
);
console.log(JSON.stringify(results, null, 2));

process.exitCode = results.some((result) => result.status === "GAP") ? 1 : 0;
