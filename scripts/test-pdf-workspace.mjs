import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { PDFDocument, PDFName } from "pdf-lib";
const require = createRequire(import.meta.url);
const js = ts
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
  .outputText.replaceAll(
    '"pdf-lib/dist/pdf-lib.esm.js"',
    JSON.stringify(pathToFileURL(require.resolve("pdf-lib")).href),
  );
const { buildPdf, loadPdfFiles, compressPdf } = await import(
  `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`
);
async function fixture(name, widths) {
  const doc = await PDFDocument.create();
  doc.setAuthor("Private author");
  doc.setTitle("Private title");
  for (const w of widths) doc.addPage([w, 700]);
  return new File([await doc.save()], name, { type: "application/pdf" });
}
const files = [
  await fixture("first.pdf", [400, 450, 500]),
  await fixture("second.pdf", [600]),
];
const choice = (source, page, rotation = 0) => ({ source, page, rotation });
test("merge preserves chosen source order, duplicates and rotation", async () => {
  const out = await PDFDocument.load(
    await buildPdf(
      files,
      [choice(1, 0), choice(0, 2, 90), choice(0, 0), choice(0, 2)],
      "merge",
    ),
  );
  assert.deepEqual(
    out.getPages().map((p) => p.getWidth()),
    [600, 500, 400, 500],
  );
  assert.equal(out.getPage(1).getRotation().angle, 90);
});
test("extract creates only selected pages; crop applies to visible box", async () => {
  const out = await PDFDocument.load(
    await buildPdf([files[0]], [choice(0, 1)], "crop", "", 20),
  );
  assert.equal(out.getPageCount(), 1);
  assert.deepEqual(out.getPage(0).getCropBox(), {
    x: 20,
    y: 20,
    width: 410,
    height: 660,
  });
  await assert.rejects(
    buildPdf([files[0]], [choice(0, 0)], "crop", "", 300),
    /margin/,
  );
});
test("numbering and watermark create valid PDFs; unsupported text is rejected", async () => {
  for (const action of ["number", "watermark"]) {
    const out = await PDFDocument.load(
      await buildPdf([files[0]], [choice(0, 0)], action, "DRAFT"),
    );
    assert.equal(out.getPageCount(), 1);
    assert.ok(out.getPage(0).node.Contents());
  }
  await assert.rejects(
    buildPdf([files[0]], [choice(0, 0)], "watermark", "हिन्दी"),
    /Latin/,
  );
});
test("metadata removes source identity and dates", async () => {
  const out = await PDFDocument.load(
    await buildPdf([files[0]], [choice(0, 0)], "metadata"),
    { updateMetadata: false },
  );
  assert.equal(out.getAuthor(), "");
  assert.equal(out.getTitle(), "");
  assert.equal(out.getCreationDate(), undefined);
  assert.equal(out.getModificationDate(), undefined);
  assert.equal(out.catalog.get(PDFName.of("Metadata")), undefined);
});
test("flatten keeps full document and makes form value permanent", async () => {
  const doc = await PDFDocument.create();
  const p = doc.addPage();
  const field = doc.getForm().createTextField("name");
  field.setText("Asha");
  field.addToPage(p);
  const file = new File([await doc.save()], "form.pdf");
  const out = await PDFDocument.load(
    await buildPdf([file], [choice(0, 0)], "flatten"),
  );
  assert.equal(out.getForm().getFields().length, 0);
  assert.equal(out.getPageCount(), 1);
});
test("reject malformed, oversized, empty and out-of-range inputs", async () => {
  await assert.rejects(loadPdfFiles([]), /Choose/);
  await assert.rejects(
    loadPdfFiles([new File(["hello"], "wrong.pdf")]),
    /not a PDF/,
  );
  await assert.rejects(
    loadPdfFiles([new File([new Uint8Array(25_000_001)], "large.pdf")]),
    /25 MB/,
  );
  await assert.rejects(buildPdf(files, [], "extract"), /Keep/);
  await assert.rejects(buildPdf(files, [choice(0, 200)], "extract"), /invalid/);
  await assert.rejects(
    compressPdf(files, [choice(0, 0)], 0.65, () => {}),
    /one PDF/,
  );
});
writeFileSync(
  "/private/tmp/registerbox-pdf-fixture.pdf",
  new Uint8Array(await files[0].arrayBuffer()),
);
