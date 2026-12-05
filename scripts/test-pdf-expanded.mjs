import test from "node:test";
import assert from "node:assert/strict";
import {
  readFileSync,
  writeFileSync,
  mkdtempSync,
  existsSync,
  mkdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import ts from "typescript";
import { PDFDocument, StandardFonts, degrees } from "pdf-lib";
import { createCanvas, DOMMatrix, ImageData, Path2D } from "@napi-rs/canvas";
import { encrypt, decrypt, optimize, inspect } from "@arshad-shah/qpdf-wasm";
const require = createRequire(import.meta.url);
Object.assign(globalThis, { DOMMatrix, ImageData, Path2D });
globalThis.document = {
  createElement(tag) {
    assert.equal(tag, "canvas");
    const canvas = createCanvas(1, 1);
    canvas.toBlob = (cb, type = "image/png", quality = 0.9) => {
      queueMicrotask(() =>
        cb(
          new Blob(
            [
              canvas.toBuffer(
                type,
                type === "image/jpeg" ? Math.round(quality * 100) : undefined,
              ),
            ],
            { type },
          ),
        ),
      );
    };
    return canvas;
  },
};
globalThis.pdfjsWorker = await import("pdfjs-dist/build/pdf.worker.mjs");
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
const fonts = join(
  dirname(require.resolve("pdfjs-dist/package.json")),
  "standard_fonts/",
);
const dir = mkdtempSync(join(tmpdir(), "registerbox-expanded-pdf-"));
const modules = new Map();
function load(url) {
  if (modules.has(url.href)) return modules.get(url.href);
  const target = pathToFileURL(join(dir, `${modules.size}.mjs`));
  modules.set(url.href, target.href);
  let code = ts.transpileModule(readFileSync(url, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  code = code
    .replace(
      /((?:from\s*|import\(\s*)['"])([^'"]+)(['"])/g,
      (_m, prefix, name, suffix) => {
        let value;
        if (name.startsWith(".")) {
          let relative = new URL(name, url);
          if (!existsSync(relative) && existsSync(relative.pathname + ".ts"))
            relative = new URL(relative.href + ".ts");
          value = relative.pathname.endsWith(".ts")
            ? load(relative)
            : relative.href;
        } else
          value =
            name === "pdf-lib/dist/pdf-lib.esm.js"
              ? pathToFileURL(require.resolve("pdf-lib")).href
              : import.meta.resolve(name);
        return prefix + value + suffix;
      },
    )
    .replaceAll("/vendor/pdfjs/standard_fonts/", fonts);
  writeFileSync(target, code);
  return target.href;
}
const core = await import(
    load(new URL("../src/lib/pdf-advanced-core.ts", import.meta.url))
  ),
  editor = await import(
    load(new URL("../src/lib/pdf-editor-engine.web.ts", import.meta.url))
  ),
  comparison = await import(
    load(new URL("../src/lib/pdf-compare.web.ts", import.meta.url))
  ),
  inspection = await import(
    load(new URL("../src/lib/pdf-inspection.web.ts", import.meta.url))
  );
const output = new URL("../output/pdf-expanded/", import.meta.url);
mkdirSync(output, { recursive: true });
const file = (name, bytes) =>
  new File([new Uint8Array(bytes)], name, { type: "application/pdf" });
async function source(count = 6) {
  const d = await PDFDocument.create(),
    font = await d.embedFont(StandardFonts.Helvetica);
  d.setTitle("Private original title");
  d.setAuthor("Private original author");
  for (let i = 0; i < count; i++) {
    const p = d.addPage([595, 842]);
    p.drawText(`PAGE_${i + 1}`, { x: 50, y: 750, size: 24, font });
    p.drawText("SECRET-8792", { x: 50, y: 690, size: 18, font });
  }
  return d;
}
const base = await source();
base.getPage(2).setRotation(degrees(90));
base.getPage(3).setCropBox(30, 80, 535, 700);
const original = file(
  "labelled.pdf",
  await base.save({ useObjectStreams: false }),
);
writeFileSync(
  new URL("labelled.pdf", output),
  new Uint8Array(await original.arrayBuffer()),
);
const formDoc = await source(1),
  form = formDoc.getForm();
const text = form.createTextField("customer");
text.setText("Asha");
text.addToPage(formDoc.getPage(0), { x: 50, y: 550, width: 200, height: 30 });
const check = form.createCheckBox("approved");
check.addToPage(formDoc.getPage(0), { x: 50, y: 500, width: 20, height: 20 });
const cities = form.createDropdown("city");
cities.addOptions(["Bengaluru", "Pune"]);
cities.addToPage(formDoc.getPage(0), { x: 90, y: 450, width: 180, height: 30 });
const radio = form.createRadioGroup("plan");
radio.addOptionToPage("Basic", formDoc.getPage(0), {
  x: 50,
  y: 400,
  width: 18,
  height: 18,
});
radio.addOptionToPage("Plus", formDoc.getPage(0), {
  x: 100,
  y: 400,
  width: 18,
  height: 18,
});
const readOnly = form.createTextField("fixed");
readOnly.setText("Keep");
readOnly.enableReadOnly();
readOnly.addToPage(formDoc.getPage(0), {
  x: 50,
  y: 350,
  width: 100,
  height: 30,
});
await formDoc.attach(
  new TextEncoder().encode("SECRET ATTACHMENT CONTENT"),
  "private-note.txt",
);
const formFile = file("form.pdf", await formDoc.save());
writeFileSync(
  new URL("form.pdf", output),
  new Uint8Array(await formFile.arrayBuffer()),
);
const glyph = createCanvas(100, 40),
  gc = glyph.getContext("2d");
gc.fillStyle = "red";
gc.fillRect(0, 0, 100, 40);
const image = glyph.toDataURL("image/png");
writeFileSync(new URL("image.png", output), glyph.toBuffer("image/png"));
const edit = (kind, extra = {}) => ({
  id: 1,
  page: 0,
  kind,
  x: 0.1,
  y: 0.3,
  w: 0.4,
  h: 0.1,
  fontSize: 18,
  color: "#222222",
  lineWidth: 2,
  ...extra,
});
async function read(bytes, render = false) {
  const task = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    standardFontDataUrl: fonts,
  });
  try {
    const pdf = await task.promise,
      pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const p = await pdf.getPage(i),
        text = await p.getTextContent(),
        v = p.getViewport({ scale: 1 });
      let hash = "";
      if (render) {
        const c = createCanvas(Math.ceil(v.width), Math.ceil(v.height));
        await p.render({
          canvas: c,
          canvasContext: c.getContext("2d"),
          viewport: v,
        }).promise;
        hash = createHash("sha256")
          .update(c.toBuffer("image/png"))
          .digest("hex");
      }
      pages.push({
        text: text.items
          .filter((x) => "str" in x)
          .map((x) => x.str)
          .join(" "),
        hash,
        annotations: await p.getAnnotations(),
      });
    }
    return {
      pages,
      attachments: await pdf.getAttachments(),
      permissions: await pdf.getPermissions(),
    };
  } finally {
    await task.destroy();
  }
}
test("ranges preserve requested order and grouping, reject invalid numbers and syntax", () => {
  assert.deepEqual(core.parsePageRange("1-3, 5, 2", 6), [0, 1, 2, 4]);
  assert.deepEqual(core.splitPlan(6, "ranges", "1-2;3,5-6"), [
    [0, 1],
    [2, 4, 5],
  ]);
  assert.deepEqual(core.splitPlan(5, "every", "", 2), [[0, 1], [2, 3], [4]]);
  for (const input of ["0", "7", "3-1", "1.2", "1,,2", "1<script>"])
    assert.throws(() => core.parsePageRange(input, 6));
});
test("split creates valid grouped PDFs with expected labelled pages", async () => {
  const parts = await core.splitPdfDocument(original, "ranges", "1-2;3,5-6");
  assert.equal(parts.length, 2);
  assert.deepEqual(
    (await read(parts[0].bytes)).pages.map((p) => p.text.match(/PAGE_\d/)?.[0]),
    ["PAGE_1", "PAGE_2"],
  );
  assert.deepEqual(
    (await read(parts[1].bytes)).pages.map((p) => p.text.match(/PAGE_\d/)?.[0]),
    ["PAGE_3", "PAGE_5", "PAGE_6"],
  );
});
test("booklet pads blanks and imposes correct front/back reading sequence", async () => {
  assert.deepEqual(core.bookletPlan(4), [
    [3, 0],
    [1, 2],
  ]);
  assert.deepEqual(core.bookletPlan(3), [
    [null, 0],
    [1, 2],
  ]);
  assert.deepEqual(core.bookletPlan(4, "right"), [
    [0, 3],
    [2, 1],
  ]);
  const f = file("four.pdf", await (await source(4)).save());
  const result = await core.layoutPdfDocument(f, "booklet", { paper: "A4" });
  assert.deepEqual(result.plan, [
    [4, 1],
    [2, 3],
  ]);
  const pages = (await read(result.bytes)).pages;
  assert.match(pages[0].text, /PAGE_4.*PAGE_1/);
  assert.match(pages[1].text, /PAGE_2.*PAGE_3/);
  writeFileSync(new URL("booklet.pdf", output), result.bytes);
});
test("N-up layouts keep all source pages and selectable text for 2/4/6/9/16 modes", async () => {
  for (const count of [2, 4, 6, 9, 16]) {
    const result = await core.layoutPdfDocument(original, "nup", {
      paper: "Letter",
      perSheet: count,
    });
    const pages = (await read(result.bytes)).pages;
    assert.equal(pages.length, Math.ceil(6 / count));
    const text = pages.map((p) => p.text).join(" ");
    for (let i = 1; i <= 6; i++) assert.match(text, new RegExp(`PAGE_${i}`));
  }
});
test("editor saves text, images, drawn/typed signatures, highlights, shapes and native comments", async () => {
  const edits = [
    edit("text", { id: 1, text: "Added text" }),
    edit("signature", { id: 2, y: 0.5, text: "Asha Example" }),
    edit("draw", {
      id: 3,
      y: 0.6,
      points: [
        [0.1, 0.6],
        [0.2, 0.65],
        [0.3, 0.6],
      ],
      h: 0.05,
    }),
    edit("image", { id: 4, y: 0.7, image }),
    edit("highlight", { id: 5, y: 0.1 }),
    edit("rectangle", { id: 6, y: 0.8 }),
    edit("comment", {
      id: 7,
      x: 0.6,
      y: 0.2,
      w: 0.03,
      h: 0.03,
      text: "Review this amount",
    }),
  ];
  const result = await editor.exportEditedPdf(original, edits);
  const checked = await read(result.bytes, true);
  assert.match(checked.pages[0].text, /Added text/);
  assert.match(checked.pages[0].text, /Asha Example/);
  assert.ok(
    checked.pages[0].annotations.some(
      (a) =>
        a.subtype === "Text" && a.contentsObj?.str === "Review this amount",
    ),
  );
  assert.notEqual(
    checked.pages[0].hash,
    (await read(await original.arrayBuffer(), true)).pages[0].hash,
  );
  writeFileSync(new URL("edited.pdf", output), result.bytes);
});
test("visual replacement is explicitly not secure redaction", async () => {
  const result = await editor.exportEditedPdf(original, [
    edit("replace", { text: "Replacement", x: 0.08, y: 0.14, w: 0.5, h: 0.07 }),
  ]);
  assert.match((await read(result.bytes)).pages[0].text, /SECRET-8792/);
  assert.equal(result.rasterized, false);
});
test("forms persist text, checkbox, dropdown and radio values while preserving read-only fields", async () => {
  const fields = await core.readPdfForm(formFile);
  assert.equal(fields.length, 5);
  const result = await editor.exportEditedPdf(formFile, [], {
    fields: {
      customer: "Meera",
      approved: true,
      city: "Bengaluru",
      plan: "Plus",
      fixed: "Overwrite",
    },
  });
  const d = await PDFDocument.load(result.bytes),
    f = d.getForm();
  assert.equal(f.getTextField("customer").getText(), "Meera");
  assert.equal(f.getCheckBox("approved").isChecked(), true);
  assert.deepEqual(f.getDropdown("city").getSelected(), ["Bengaluru"]);
  assert.equal(f.getRadioGroup("plan").getSelected(), "Plus");
  assert.equal(f.getTextField("fixed").getText(), "Keep");
  writeFileSync(new URL("filled.pdf", output), result.bytes);
  const flat = await editor.exportEditedPdf(formFile, [], {
    fields: { customer: "Meera" },
    flatten: true,
  });
  assert.equal(
    (await PDFDocument.load(flat.bytes)).getForm().getFields().length,
    0,
  );
});
test("secure redaction burns pixels and removes original text, forms, metadata and attachments", async () => {
  const matches = await editor.findPdfRedactions(formFile, "SECRET-8792");
  assert.ok(matches.length);
  const result = await editor.exportEditedPdf(
    formFile,
    matches.map((m, i) => ({ ...m, id: i + 1 })),
  );
  assert.equal(result.rasterized, true);
  const checked = await read(result.bytes);
  assert.ok(checked.pages.every((p) => !p.text.trim()));
  assert.equal(checked.attachments, null);
  const d = await PDFDocument.load(result.bytes, { updateMetadata: false });
  assert.equal(d.getAuthor(), undefined);
  assert.equal(d.getForm().getFields().length, 0);
  writeFileSync(new URL("redacted.pdf", output), result.bytes);
  const task = pdfjs.getDocument({ data: new Uint8Array(result.bytes) });
  try {
    const p = await (await task.promise).getPage(1),
      v = p.getViewport({ scale: 1 }),
      c = createCanvas(Math.ceil(v.width), Math.ceil(v.height));
    await p.render({
      canvas: c,
      canvasContext: c.getContext("2d"),
      viewport: v,
    }).promise;
    const m = matches[0],
      pixel = c
        .getContext("2d")
        .getImageData(
          Math.floor((m.x + m.w / 2) * c.width),
          Math.floor((m.y + m.h / 2) * c.height),
          1,
          1,
        ).data;
    assert.ok(pixel[0] < 8 && pixel[1] < 8 && pixel[2] < 8);
    writeFileSync(
      new URL("redacted-preview.png", output),
      c.toBuffer("image/png"),
    );
  } finally {
    await task.destroy();
  }
});
test("QPDF AES-256 requires a password, rejects wrong passwords and decrypts without losing text", async () => {
  const result = await encrypt(new Uint8Array(await original.arrayBuffer()), {
    userPassword: "reader-test",
    ownerPassword: "owner-test",
  });
  assert.equal((await inspect(result.bytes)).needsPassword, true);
  await assert.rejects(
    decrypt(result.bytes, "wrong"),
    (error) => error.code === "WRONG_PASSWORD",
  );
  const plain = await decrypt(result.bytes, "reader-test");
  assert.equal((await read(plain.bytes)).pages.length, 6);
  assert.match((await read(plain.bytes)).pages[0].text, /PAGE_1/);
  writeFileSync(new URL("protected.pdf", output), result.bytes);
});
test("QPDF permission flags disable printing, copying and modification in conforming readers", async () => {
  const e = await encrypt(new Uint8Array(await original.arrayBuffer()), {
    userPassword: "reader-test",
    ownerPassword: "owner-test",
    permissions: {
      print: "none",
      modify: "none",
      extract: false,
      annotate: false,
      form: false,
      assemble: false,
      modifyOther: false,
    },
  });
  const task = pdfjs.getDocument({
    data: new Uint8Array(e.bytes),
    password: "reader-test",
    standardFontDataUrl: fonts,
  });
  try {
    const perms = await (await task.promise).getPermissions();
    assert.ok(!perms.has(pdfjs.PermissionFlag.PRINT));
    assert.ok(!perms.has(pdfjs.PermissionFlag.COPY));
    assert.ok(!perms.has(pdfjs.PermissionFlag.MODIFY_CONTENTS));
  } finally {
    await task.destroy();
  }
});
test("lossless optimisation keeps selectable text and rendered pixels", async () => {
  const input = new Uint8Array(await original.arrayBuffer()),
    optimised = await optimize(input, {
      objectStreams: "generate",
      compressStreams: true,
      recompressFlate: true,
      removeUnreferenced: true,
    });
  const a = await read(input, true),
    b = await read(optimised.bytes, true);
  assert.deepEqual(
    b.pages.map((p) => p.text),
    a.pages.map((p) => p.text),
  );
  assert.deepEqual(
    b.pages.map((p) => p.hash),
    a.pages.map((p) => p.hash),
  );
  writeFileSync(new URL("lossless.pdf", output), optimised.bytes);
});
test("inspector reads accurate pages, fonts, forms, metadata and attachment bytes", async () => {
  const report = await inspection.inspectPdfDocument(formFile);
  assert.equal(report.pageCount, 1);
  assert.equal(report.author, "Private original author");
  assert.ok(report.fonts.some((f) => f.name.includes("Helvetica")));
  assert.equal(report.formFields.length, 5);
  assert.equal(report.attachmentCount, 1);
  assert.equal(
    new TextDecoder().decode(report.attachments[0].bytes),
    "SECRET ATTACHMENT CONTENT",
  );
  const updated = await inspection.updatePdfMetadata(formFile, {
    title: "New title",
    author: "New author",
    subject: "New subject",
    keywords: "one,two",
  });
  const d = await PDFDocument.load(updated);
  assert.equal(d.getTitle(), "New title");
  assert.equal(d.getAuthor(), "New author");
});
test("comparison reports zero for identical pages, positive for edits and flags missing pages", async () => {
  const same = await comparison.createPdfComparison([original, original]);
  try {
    assert.equal((await same.compare(0, false)).result.changedPercent, 0);
  } finally {
    await same.close();
  }
  const edited = await editor.exportEditedPdf(original, [
    edit("text", { text: "CHANGED CONTENT" }),
  ]);
  const changed = await comparison.createPdfComparison([
    original,
    file("changed.pdf", edited.bytes),
  ]);
  try {
    assert.ok((await changed.compare(0, false)).result.changedPercent > 0);
  } finally {
    await changed.close();
  }
  const short = await comparison.createPdfComparison([original, formFile]);
  try {
    const result = (await short.compare(2, false)).result;
    assert.equal(result.leftPresent, true);
    assert.equal(result.rightPresent, false);
  } finally {
    await short.close();
  }
});
test("invalid editor coordinates, oversized objects and invalid split groups reject cleanly", async () => {
  await assert.rejects(
    editor.exportEditedPdf(original, [edit("text", { x: -1, text: "bad" })]),
    /invalid/,
  );
  await assert.rejects(
    editor.exportEditedPdf(original, [
      edit("text", { page: 500, text: "bad" }),
    ]),
    /invalid/,
  );
  await assert.rejects(
    core.splitPdfDocument(original, "every", "", 0),
    /Group size/,
  );
});
test.after(() => rmSync(dir, { recursive: true, force: true }));
