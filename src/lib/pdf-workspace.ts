import { type PdfAction } from "./pdf-tool-content";
export type PdfPageChoice = { source: number; page: number; rotation: number };
export async function readPdf(file: File) {
  const { PDFDocument } = await import("pdf-lib/dist/pdf-lib.esm.js");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!new TextDecoder().decode(bytes.subarray(0, 1024)).includes("%PDF-"))
    throw new Error(`${file.name} is not a PDF.`);
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch {
    throw new Error(
      `Could not open ${file.name}. Use a valid, unencrypted PDF.`,
    );
  }
}
export async function loadPdfFiles(files: File[]) {
  if (!files.length || files.length > 20)
    throw new Error("Choose between 1 and 20 PDF files.");
  if (files.reduce((n, f) => n + f.size, 0) > 25_000_000)
    throw new Error("Choose files up to 25 MB combined.");
  const docs = [];
  let count = 0;
  for (const file of files) {
    const doc = await readPdf(file);
    count += doc.getPageCount();
    if (count > 100) throw new Error("Use up to 100 pages combined.");
    docs.push(doc);
  }
  return docs;
}
export async function buildPdf(
  files: File[],
  choices: PdfPageChoice[],
  action: PdfAction,
  text = "",
  margin = 18,
) {
  const { PDFDocument, StandardFonts, PDFName, degrees, rgb } =
    await import("pdf-lib/dist/pdf-lib.esm.js");
  const docs = await loadPdfFiles(files);
  if (!choices.length || choices.length > 200)
    throw new Error("Keep between 1 and 200 pages in the output.");
  // Keep forms for flattening; copying pages alone does not preserve the form tree.
  if (action === "flatten") {
    if (docs.length !== 1) throw new Error("Flatten one document at a time.");
    docs[0].getForm().flatten();
    return docs[0].save();
  }
  const out = await PDFDocument.create();
  const ordered = action === "reverse" ? [...choices].reverse() : choices;
  for (const choice of ordered) {
    const source = docs[choice.source];
    if (!source || choice.page < 0 || choice.page >= source.getPageCount())
      throw new Error("The page selection is invalid.");
    const [page] = await out.copyPages(source, [choice.page]);
    out.addPage(page);
    page.setRotation(
      degrees((page.getRotation().angle + choice.rotation) % 360),
    );
  }
  const font = await out.embedFont(StandardFonts.Helvetica);
  for (const [i, page] of out.getPages().entries()) {
    const { width, height } = page.getSize();
    if (action === "watermark") {
      if (!text.trim() || text.length > 80)
        throw new Error("Enter a watermark of 1–80 characters.");
      try {
        font.encodeText(text);
      } catch {
        throw new Error("Use Latin letters and numbers for this watermark.");
      }
      const size = Math.min(
        40,
        (width - 40) / Math.max(1, font.widthOfTextAtSize(text, 1)),
      );
      page.drawText(text, {
        x: (width - font.widthOfTextAtSize(text, size)) / 2,
        y: height / 2,
        size,
        font,
        color: rgb(0.35, 0.35, 0.35),
        opacity: 0.25,
      });
    }
    if (action === "number") {
      // Anchor to the visible CropBox and counter the page's display rotation.
      const box = page.getCropBox();
      const rotation = ((page.getRotation().angle % 360) + 360) % 360;
      const displayWidth = rotation % 180 === 0 ? box.width : box.height;
      const displayHeight = rotation % 180 === 0 ? box.height : box.width;
      const inset = Math.min(24, displayWidth * 0.1);
      const bottom = Math.min(18, displayHeight * 0.1);
      const label = `${i + 1} / ${choices.length}`;
      const size = Math.min(
        10,
        (displayWidth - 2 * inset) / font.widthOfTextAtSize(label, 1),
      );
      const positions: Record<number, [number, number]> = {
        0: [box.x + inset, box.y + bottom],
        90: [box.x + box.width - bottom, box.y + inset],
        180: [box.x + box.width - inset, box.y + box.height - bottom],
        270: [box.x + bottom, box.y + box.height - inset],
      };
      const [x, y] = positions[rotation];
      page.drawText(label, { x, y, size, font, rotate: degrees(rotation) });
    }
    if (action === "crop") {
      const box = page.getCropBox();
      if (
        !Number.isFinite(margin) ||
        margin < 0 ||
        margin * 2 >= Math.min(box.width, box.height)
      )
        throw new Error(
          "Choose a margin smaller than half the page width and height.",
        );
      page.setCropBox(
        box.x + margin,
        box.y + margin,
        box.width - margin * 2,
        box.height - margin * 2,
      );
    }
  }
  if (action === "metadata") {
    out.setTitle("");
    out.setAuthor("");
    out.setSubject("");
    out.setKeywords([]);
    out.setCreator("");
    out.setProducer("");
    const info = out.context.lookup(out.context.trailerInfo.Info);
    if (info && "delete" in info) {
      const dict = info as import("pdf-lib").PDFDict;
      dict.delete(PDFName.of("CreationDate"));
      dict.delete(PDFName.of("ModDate"));
    }
    // A fresh document does not inherit the source Info or catalog XMP streams.
  }
  return out.save({ useObjectStreams: true });
}
export async function compressPdf(
  files: File[],
  choices: PdfPageChoice[],
  quality: number,
  progress: (s: string) => void,
) {
  if (files.length !== 1) throw new Error("Compress one PDF at a time.");
  if (!choices.length || choices.length > 100)
    throw new Error("Compress between 1 and 100 pages.");
  if (!Number.isFinite(quality) || quality < 0.3 || quality > 0.9)
    throw new Error("Choose quality between 30% and 90%.");
  const docs = await loadPdfFiles(files);
  if (
    choices.some(
      (p) =>
        p.source !== 0 ||
        !Number.isInteger(p.page) ||
        p.page < 0 ||
        p.page >= docs[0].getPageCount(),
    )
  )
    throw new Error("The page selection is invalid.");
  const { PDFDocument } = await import("pdf-lib/dist/pdf-lib.esm.js");
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.mjs";
  const out = await PDFDocument.create();
  for (let source = 0; source < files.length; source++) {
    const task = pdfjs.getDocument({
      data: new Uint8Array(await files[source].arrayBuffer()),
      cMapUrl: "/vendor/pdfjs/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "/vendor/pdfjs/standard_fonts/",
      wasmUrl: "/vendor/pdfjs/wasm/",
    });
    try {
      const doc = await task.promise;
      // Render in final selection order, including duplicates.
      for (const choice of choices.filter((p) => p.source === source)) {
        progress(
          `Rendering page ${out.getPageCount() + 1} of ${choices.length}…`,
        );
        const page = await doc.getPage(choice.page + 1);
        const natural = page.getViewport({
          scale: 1,
          rotation: page.rotate + choice.rotation,
        });
        const scale = Math.min(
          1.5,
          8192 / Math.max(natural.width, natural.height),
          Math.sqrt(4_000_000 / (natural.width * natural.height)),
        );
        const view = page.getViewport({
          scale,
          rotation: page.rotate + choice.rotation,
        });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(view.width);
        canvas.height = Math.ceil(view.height);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas is unavailable.");
        await page.render({
          canvasContext: ctx,
          canvas,
          viewport: view,
          background: "rgb(255,255,255)",
        }).promise;
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            (b) =>
              b ? resolve(b) : reject(new Error("Could not render page.")),
            "image/jpeg",
            quality,
          ),
        );
        const image = await out.embedJpg(await blob.arrayBuffer());
        const target = out.addPage([natural.width, natural.height]);
        target.drawImage(image, {
          x: 0,
          y: 0,
          width: natural.width,
          height: natural.height,
        });
        canvas.width = 0;
        canvas.height = 0;
        page.cleanup();
      }
    } finally {
      await task.destroy();
    }
  }
  const raster = await out.save();
  const unchanged =
    choices.length === docs[0].getPageCount() &&
    choices.every((p, i) => p.page === i && p.rotation % 360 === 0);
  const baseline = unchanged
    ? new Uint8Array(await files[0].arrayBuffer())
    : await buildPdf(files, choices, "organise");
  if (raster.byteLength >= baseline.byteLength)
    return {
      bytes: baseline,
      rasterized: false,
      message: unchanged
        ? "Image compression would make this file larger. Your original PDF was kept."
        : "Image compression would make this file larger. Your edited pages were kept without rasterising.",
    };
  return {
    bytes: raster,
    rasterized: true,
    message:
      "A smaller image-only copy was created. Selectable text, links and form fields are not preserved.",
  };
}
