import { loadPdfFiles } from "./pdf-workspace";
import { fillPdfFields, type FormValue } from "./pdf-advanced-core";
import { openBrowserPdf, canvasPng } from "./pdf-browser.web";
import { inspectConverterRaster } from "./converter-images.web";
export type EditKind =
  | "text"
  | "replace"
  | "image"
  | "signature"
  | "draw"
  | "highlight"
  | "underline"
  | "rectangle"
  | "comment"
  | "redact";
export type PdfEdit = {
  id: number;
  page: number;
  kind: EditKind;
  x: number;
  y: number;
  w: number;
  h: number;
  text?: string;
  fontSize: number;
  color: string;
  lineWidth: number;
  image?: string;
  points?: [number, number][];
};
export type EditorExportOptions = {
  fields?: Record<string, FormValue>;
  flatten?: boolean;
};
function dataBytes(url: string) {
  const value = url.split(",")[1];
  if (!value || !/^data:image\/(png|jpeg);base64,/.test(url))
    throw new Error("Use a PNG or JPEG image.");
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}
export async function editorImage(file: File) {
  if (!file.size || file.size > 5_000_000)
    throw new Error("Choose a PNG or JPEG up to 5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer()),
    info = inspectConverterRaster(bytes);
  if (!info || !["png", "jpeg"].includes(info.kind))
    throw new Error("Choose a real PNG or JPEG image.");
  const url = URL.createObjectURL(
    new Blob([bytes], { type: `image/${info.kind}` }),
  );
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const ratio = Math.min(
      1,
      2048 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image rendering is unavailable.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return {
      url: canvas.toDataURL(
        info.kind === "jpeg" ? "image/jpeg" : "image/png",
        0.92,
      ),
      ratio: canvas.width / canvas.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function exportEditedPdf(
  file: File,
  edits: PdfEdit[],
  options: EditorExportOptions = {},
  progress: (text: string) => void = () => {},
) {
  const [pdfDocument] = await loadPdfFiles([file]);
  if (
    edits.length > 500 ||
    edits.reduce((n, e) => n + (e.points?.length || 0), 0) > 30_000
  )
    throw new Error(
      "Use up to 500 edits and 30,000 drawing points per export.",
    );
  for (const edit of edits) {
    if (
      !Number.isInteger(edit.page) ||
      edit.page < 0 ||
      edit.page >= pdfDocument.getPageCount() ||
      [edit.x, edit.y, edit.w, edit.h, edit.fontSize, edit.lineWidth].some(
        (v) => !Number.isFinite(v),
      ) ||
      edit.x < 0 ||
      edit.y < 0 ||
      edit.w < 0 ||
      edit.h < 0 ||
      edit.x + edit.w > 1.001 ||
      edit.y + edit.h > 1.001 ||
      !/^#[0-9a-f]{6}$/i.test(edit.color)
    )
      throw new Error("An edit has invalid page coordinates or colour.");
    if (
      edit.points?.some(
        (point) =>
          point.length !== 2 ||
          point.some(
            (value) => !Number.isFinite(value) || value < 0 || value > 1,
          ),
      )
    )
      throw new Error("Drawing points must stay on the page.");
    if (
      (edit.text?.length || 0) > 10_000 ||
      (edit.image?.length || 0) > 12_000_000
    )
      throw new Error("An editor object is too large.");
  }
  const images = new Map<string, Uint8Array>();
  let imageBytes = 0, imagePixels = 0;
  for (const edit of edits) if (edit.image && !images.has(edit.image)) {
    const bytes = dataBytes(edit.image), info = inspectConverterRaster(bytes);
    if (!info || !['png','jpeg'].includes(info.kind)) throw new Error('An image is not a supported PNG or JPEG.');
    imageBytes += bytes.length; imagePixels += info.width * info.height;
    if (imageBytes > 25_000_000 || imagePixels > 40_000_000) throw new Error('Editor images exceed 25 MB or 40 megapixels combined. Use fewer or smaller images.');
    images.set(edit.image, bytes);
  }
  await fillPdfFields(pdfDocument, options.fields || {}, options.flatten);
  const { StandardFonts, rgb, degrees, PDFName, PDFHexString, PDFDocument } =
    await import("pdf-lib/dist/pdf-lib.esm.js");
  const font = await pdfDocument.embedFont(StandardFonts.Helvetica),
    signature = await pdfDocument.embedFont(StandardFonts.TimesRomanItalic);
  const embeddedImages = new Map<string, import('pdf-lib').PDFImage>();
  const source = await openBrowserPdf(file);
  try {
    for (let index = 0; index < pdfDocument.getPageCount(); index++) {
      progress(
        `Applying edits to page ${index + 1} of ${pdfDocument.getPageCount()}…`,
      );
      const page = pdfDocument.getPage(index),
        browserPage = await source.pdf.getPage(index + 1),
        viewport = browserPage.getViewport({ scale: 1 });
      const unit = browserPage.userUnit || 1;
      const point = (x: number, y: number) =>
        viewport.convertToPdfPoint(x * viewport.width, y * viewport.height);
      for (const edit of edits.filter(
        (e) => e.page === index && e.kind !== "redact",
      )) {
        const tl = point(edit.x, edit.y),
          br = point(edit.x + edit.w, edit.y + edit.h);
        const x = Math.min(tl[0], br[0]),
          y = Math.min(tl[1], br[1]),
          width = Math.abs(tl[0] - br[0]),
          height = Math.abs(tl[1] - br[1]);
        const color = rgb(
          parseInt(edit.color.slice(1, 3), 16) / 255,
          parseInt(edit.color.slice(3, 5), 16) / 255,
          parseInt(edit.color.slice(5, 7), 16) / 255,
        );
        if (
          edit.kind === "highlight" ||
          edit.kind === "rectangle" ||
          edit.kind === "replace"
        )
          page.drawRectangle({
            x,
            y,
            width,
            height,
            color:
              edit.kind === "replace"
                ? rgb(1, 1, 1)
                : edit.kind === "highlight"
                  ? color
                  : undefined,
            opacity: edit.kind === "highlight" ? 0.3 : 1,
            borderColor: edit.kind === "rectangle" ? color : undefined,
            borderWidth: edit.kind === "rectangle" ? edit.lineWidth / unit : 0,
          });
        if (
          edit.kind === "draw" ||
          (edit.kind === "signature" && edit.points?.length)
        ) {
          const points = edit.points || [];
          for (let i = 1; i < points.length; i++) {
            const a = point(...points[i - 1]),
              b = point(...points[i]);
            page.drawLine({
              start: { x: a[0], y: a[1] },
              end: { x: b[0], y: b[1] },
              thickness: edit.lineWidth / unit,
              color,
            });
          }
        } else if (edit.kind === "underline") {
          const a = point(edit.x, edit.y + edit.h),
            b = point(edit.x + edit.w, edit.y + edit.h);
          page.drawLine({
            start: { x: a[0], y: a[1] },
            end: { x: b[0], y: b[1] },
            thickness: edit.lineWidth / unit,
            color,
          });
        } else if (edit.kind === "comment") {
          const annotation = pdfDocument.context.obj({
            Type: "Annot",
            Subtype: "Text",
            Rect: [x, y, x + Math.max(width, 18), y + Math.max(height, 18)],
            Contents: PDFHexString.fromText(edit.text || "Comment"),
            T: PDFHexString.fromText("RegisterBox"),
            Name: "Comment",
            C: [1, 0.8, 0.1],
            F: 4,
          });
          page.node.addAnnot(pdfDocument.context.register(annotation));
        } else if (edit.kind === "image" && edit.image) {
          const bytes = images.get(edit.image)!;
          let image = embeddedImages.get(edit.image);
          if (!image) {
            image = edit.image.startsWith("data:image/png") ? await pdfDocument.embedPng(bytes) : await pdfDocument.embedJpg(bytes);
            embeddedImages.set(edit.image, image);
          }
          const origin = point(edit.x, edit.y + edit.h);
          page.drawImage(image, {
            x: origin[0],
            y: origin[1],
            width: (edit.w * viewport.width) / unit,
            height: (edit.h * viewport.height) / unit,
            rotate: degrees(browserPage.rotate),
          });
        } else if (
          edit.kind === "text" ||
          edit.kind === "replace" ||
          (edit.kind === "signature" && edit.text)
        ) {
          const selectedFont = edit.kind === "signature" ? signature : font;
          const fontSize = Math.max(6, Math.min(96, edit.fontSize));
          const lines = (edit.text || "").split("\n");
          let unicode = false;
          try {
            lines.forEach((line) => selectedFont.encodeText(line));
          } catch {
            unicode = true;
          }
          if (unicode) {
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.ceil(edit.w * viewport.width * 2));
            canvas.height = Math.max(
              1,
              Math.ceil(
                Math.max(
                  edit.h * viewport.height,
                  lines.length * fontSize * 1.3,
                ) * 2,
              ),
            );
            const ctx = canvas.getContext("2d");
            if (!ctx) throw new Error("Text rendering is unavailable.");
            ctx.font = `${fontSize * 2}px sans-serif`;
            ctx.fillStyle = edit.color;
            ctx.textBaseline = "top";
            lines.forEach((line, i) =>
              ctx.fillText(line, 0, i * fontSize * 2.4),
            );
            const image = await pdfDocument.embedPng(await canvasPng(canvas));
            const origin = point(
              edit.x,
              edit.y + canvas.height / 2 / viewport.height,
            );
            page.drawImage(image, {
              x: origin[0],
              y: origin[1],
              width: canvas.width / 2 / unit,
              height: canvas.height / 2 / unit,
              rotate: degrees(browserPage.rotate),
            });
          } else {
            for (const [i, line] of lines.entries()) {
              const origin = point(
                edit.x,
                edit.y + (fontSize * (1 + i * 1.2)) / viewport.height,
              );
              page.drawText(line, {
                x: origin[0],
                y: origin[1],
                size: fontSize / unit,
                font: selectedFont,
                color,
                rotate: degrees(browserPage.rotate),
              });
            }
          }
        }
      }
      browserPage.cleanup();
    }
  } finally {
    await source.close();
  }
  if (!edits.some((e) => e.kind === "redact"))
    return { bytes: await pdfDocument.save(), rasterized: false };
  // Rebuild every page, not just cover text. No original objects, attachments,
  // annotations, metadata or hidden text streams enter the redacted pdfDocument.
  const edited = await openBrowserPdf(await pdfDocument.save()),
    output = await PDFDocument.create();
  output.setProducer("RegisterBox");
  output.setCreator("RegisterBox PDF redaction");
  let totalImages = 0;
  try {
    for (let i = 0; i < edited.pdf.numPages; i++) {
      progress(
        `Permanently redacting page ${i + 1} of ${edited.pdf.numPages}…`,
      );
      const page = await edited.pdf.getPage(i + 1),
        natural = page.getViewport({ scale: 1 });
      const scale = Math.min(
        2,
        8192 / Math.max(natural.width, natural.height),
        Math.sqrt(6_000_000 / (natural.width * natural.height)),
      );
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Redaction rendering is unavailable.");
      await page.render({
        canvas,
        canvasContext: ctx,
        viewport,
        background: "rgb(255,255,255)",
      }).promise;
      ctx.fillStyle = "#000000";
      for (const edit of edits.filter(
        (e) => e.page === i && e.kind === "redact",
      ))
        ctx.fillRect(
          Math.floor(edit.x * canvas.width),
          Math.floor(edit.y * canvas.height),
          Math.ceil(edit.w * canvas.width) + 1,
          Math.ceil(edit.h * canvas.height) + 1,
        );
      const png = await canvasPng(canvas);
      totalImages += png.length;
      if (totalImages > 100_000_000)
        throw new Error("Redacted output is too large. Use fewer pages.");
      const image = await output.embedPng(png);
      output
        .addPage([natural.width, natural.height])
        .drawImage(image, {
          x: 0,
          y: 0,
          width: natural.width,
          height: natural.height,
        });
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
    }
    const info = output.context.lookup(output.context.trailerInfo.Info);
    if (info && "delete" in info)
      (info as import("pdf-lib").PDFDict).delete(PDFName.of("Author"));
    return { bytes: await output.save(), rasterized: true };
  } finally {
    await edited.close();
  }
}
export async function findPdfRedactions(
  file: File,
  term: string,
): Promise<Omit<PdfEdit, "id">[]> {
  if (!term.trim()) throw new Error("Enter text to find.");
  const source = await openBrowserPdf(file),
    matches: Omit<PdfEdit, "id">[] = [];
  try {
    for (let index = 0; index < source.pdf.numPages; index++) {
      const page = await source.pdf.getPage(index + 1),
        viewport = page.getViewport({ scale: 1 });
      const text = await page.getTextContent();
      const items = text.items.filter(
        (item): item is import("pdfjs-dist/types/src/display/api").TextItem =>
          "str" in item,
      );
      let joined = "";
      const ranges = items.map((item) => {
        const start = joined.length;
        joined += item.str + " ";
        return { item, start, end: joined.length };
      });
      const needle = term.toLowerCase();
      const haystack = joined.toLowerCase();
      const found = new Set<number>();
      for (
        let at = haystack.indexOf(needle);
        at >= 0;
        at = haystack.indexOf(needle, at + Math.max(1, needle.length))
      )
        ranges.forEach((range, i) => {
          if (range.start < at + needle.length && range.end > at) found.add(i);
        });
      for (const i of found) {
        const item = items[i],
          [a, b, c, d, e, f] = item.transform;
        const length = Math.hypot(a, b) || 1,
          vertical = Math.hypot(c, d) || 1;
        const corners = [
          [0, -0.3],
          [item.width, -0.3],
          [0, 1.3],
          [item.width, 1.3],
        ].map(([x, y]) =>
          viewport.convertToViewportPoint(
            e + (a / length) * x + (c / vertical) * y * item.height,
            f + (b / length) * x + (d / vertical) * y * item.height,
          ),
        );
        const left = Math.max(0, Math.min(...corners.map((p) => p[0])) - 2),
          top = Math.max(0, Math.min(...corners.map((p) => p[1])) - 2),
          right = Math.min(
            viewport.width,
            Math.max(...corners.map((p) => p[0])) + 2,
          ),
          bottom = Math.min(
            viewport.height,
            Math.max(...corners.map((p) => p[1])) + 2,
          );
        matches.push({
          page: index,
          kind: "redact",
          x: left / viewport.width,
          y: top / viewport.height,
          w: (right - left) / viewport.width,
          h: (bottom - top) / viewport.height,
          fontSize: 14,
          color: "#000000",
          lineWidth: 2,
        });
      }
      page.cleanup();
    }
    return matches;
  } finally {
    await source.close();
  }
}
