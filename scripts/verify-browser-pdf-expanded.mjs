import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { inspect, decrypt } from '@arshad-shah/qpdf-wasm';
import { createCanvas, DOMMatrix, ImageData, Path2D } from '@napi-rs/canvas';
Object.assign(globalThis, { DOMMatrix, ImageData, Path2D });
globalThis.pdfjsWorker = await import('pdfjs-dist/build/pdf.worker.mjs');
const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
const require = createRequire(import.meta.url);
const fonts = join(dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts/');
const root = new URL('../output/pdf-expanded/', import.meta.url);
const bytes = name => new Uint8Array(readFileSync(new URL(name, root)));
async function read(data, { password, render = false } = {}) {
  const task = pdfjs.getDocument({ data: new Uint8Array(data), password, standardFontDataUrl: fonts });
  try {
    const doc = await task.promise, pages = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const p = await doc.getPage(n), t = await p.getTextContent();
      let hash;
      if (render) {
        const v = p.getViewport({ scale: 1 }), c = createCanvas(Math.ceil(v.width), Math.ceil(v.height));
        await p.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v }).promise;
        hash = createHash('sha256').update(c.toBuffer('image/png')).digest('hex');
      }
      pages.push({ text: t.items.filter(i => 'str' in i).map(i => i.str).join(' '), annotations: await p.getAnnotations(), hash });
    }
    return { pages, attachments: await doc.getAttachments(), permissions: await doc.getPermissions() };
  } finally { await task.destroy(); }
}
const results = [];
const edited = await read(bytes('browser-edited.pdf'));
assert.match(edited.pages[0].text, /Browser text added/);
assert.match(edited.pages[0].text, /Browser Signer/);
assert.ok(edited.pages[0].annotations.some(a => a.contentsObj?.str === 'Browser review comment'));
results.push({ check: 'Editor download contains added text, signature and native comment', status: 'PASS' });
const filled = (await PDFDocument.load(bytes('browser-filled.pdf'))).getForm();
assert.equal(filled.getTextField('customer').getText(), 'Browser Meera');
assert.equal(filled.getCheckBox('approved').isChecked(), true);
assert.deepEqual(filled.getDropdown('city').getSelected(), ['Pune']);
assert.equal(filled.getRadioGroup('plan').getSelected(), 'Plus');
assert.equal(filled.getTextField('fixed').getText(), 'Keep');
assert.equal(filled.getTextField('fixed').isReadOnly(), true);
results.push({ check: 'Browser form values persist, including radio/dropdown and read-only fields', status: 'PASS' });
const redacted = await read(bytes('browser-redacted.pdf'));
assert.equal(redacted.pages[0].text.trim(), '');
assert.equal(redacted.attachments, null);
const clean = await PDFDocument.load(bytes('browser-redacted.pdf'));
assert.equal(clean.getForm().getFields().length, 0);
assert.ok(!clean.getAuthor());
results.push({ check: 'Redacted download has no source text, attachments, fields or author metadata', status: 'PASS' });
const split = Object.values(unzipSync(bytes('browser-split.zip')));
assert.equal(split.length, 2);
for (const [index, order] of [[0, [1, 2]], [1, [3, 5, 6]]]) {
  const p = await read(split[index]);
  assert.deepEqual(p.pages.map(p => Number(p.text.match(/PAGE_(\d+)/)?.[1])), order);
}
results.push({ check: 'Range groups export pages 1,2 and 3,5,6 in two valid PDFs', status: 'PASS' });
const booklet = await read(bytes('browser-booklet.pdf'));
assert.equal(booklet.pages.length, 4);
assert.deepEqual(booklet.pages.map(p => [...p.text.matchAll(/PAGE_(\d+)/g)].map(m => Number(m[1]))), [[1], [2], [6, 3], [4, 5]]);
results.push({ check: 'Six-page booklet imposes four correct faces with two blank positions', status: 'PASS' });
const original = await read(bytes('labelled.pdf'), { render: true });
const optimised = await read(bytes('browser-lossless.pdf'), { render: true });
assert.deepEqual(optimised.pages.map(p => [p.text, p.hash]), original.pages.map(p => [p.text, p.hash]));
assert.ok(bytes('browser-lossless.pdf').length <= bytes('labelled.pdf').length);
results.push({ check: 'Lossless browser output preserves selectable text and identical rendered pixels without growing', status: 'PASS' });
assert.equal((await PDFDocument.load(bytes('browser-metadata.pdf'))).getAuthor(), 'Verified browser author');
results.push({ check: 'Inspector metadata edit persists in downloaded PDF', status: 'PASS' });
const report = JSON.parse(readFileSync(new URL('browser-comparison.json', root), 'utf8'));
assert.equal(report.pages.length, 1);
assert.ok(report.pages[0].changedPercent > 0);
assert.equal(report.pages[0].textChanged, true);
results.push({ check: 'Comparison download reports actual visual and text changes', status: 'PASS' });
assert.equal((await inspect(bytes('browser-protected.pdf'))).needsPassword, true);
await assert.rejects(decrypt(bytes('browser-protected.pdf'), 'incorrect'), e => e.code === 'WRONG_PASSWORD');
const protectedDoc = await read(bytes('browser-protected.pdf'), { password: 'Reader-test-456' });
assert.equal(protectedDoc.pages.length, 6);
assert.ok(!protectedDoc.permissions.has(pdfjs.PermissionFlag.PRINT));
assert.ok(!protectedDoc.permissions.has(pdfjs.PermissionFlag.COPY));
assert.deepEqual((await read(bytes('browser-unlocked.pdf'))).pages.map(p => p.text), original.pages.map(p => p.text));
results.push({ check: 'Protected browser output enforces opening password and print/copy flags; unlocked output keeps text', status: 'PASS' });
writeFileSync(new URL('browser-results.json', root), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
