import { loadPdfFiles } from "./pdf-workspace";
import { readPdfForm } from "./pdf-advanced-core";
import { openBrowserPdf } from "./pdf-browser.web";
export async function inspectPdfDocument(file: File) {
  const [pdf] = await loadPdfFiles([file]);
  const { PDFDict, PDFName, PDFArray } =
    await import("pdf-lib/dist/pdf-lib.esm.js");
  const fonts: {
    name: string;
    subtype: string;
    embedded: boolean;
    pages: number[];
  }[] = [];
  const images: {
    width: number;
    height: number;
    colorSpace: string;
    filter: string;
    page: number;
  }[] = [];
  const names = (object: import("pdf-lib").PDFObject | undefined) =>
    object?.toString().slice(0, 300) || "";
  for (let i = 0; i < pdf.getPageCount(); i++) {
    const visited = new Set<import("pdf-lib").PDFDict>();
    function resources(dict: import("pdf-lib").PDFDict | undefined, depth = 0) {
      if (!dict || visited.has(dict) || depth > 8 || visited.size > 1000)
        return;
      visited.add(dict);
      const fontDict = dict.lookupMaybe(PDFName.of("Font"), PDFDict);
      if (fontDict)
        for (const [, value] of fontDict.entries()) {
          const font = pdf.context.lookup(value);
          if (!(font instanceof PDFDict)) continue;
          const descendants = font.lookupMaybe(
            PDFName.of("DescendantFonts"),
            PDFArray,
          );
          const child = descendants?.lookup(0, PDFDict) || font;
          const descriptor = child.lookupMaybe(
            PDFName.of("FontDescriptor"),
            PDFDict,
          );
          const name =
            names(font.get(PDFName.of("BaseFont"))) ||
            names(child.get(PDFName.of("BaseFont")));
          const subtype = names(font.get(PDFName.of("Subtype")));
          const embedded =
            !!descriptor &&
            ["FontFile", "FontFile2", "FontFile3"].some((key) =>
              descriptor.has(PDFName.of(key)),
            );
          const existing = fonts.find(
            (f) =>
              f.name === name &&
              f.subtype === subtype &&
              f.embedded === embedded,
          );
          if (existing) {
            if (!existing.pages.includes(i + 1)) existing.pages.push(i + 1);
          } else fonts.push({ name, subtype, embedded, pages: [i + 1] });
        }
      const objects = dict.lookupMaybe(PDFName.of("XObject"), PDFDict);
      if (objects)
        for (const [, reference] of objects.entries()) {
          const stream = pdf.context.lookup(reference);
          if (!stream || !("dict" in stream)) continue;
          const image = stream.dict as import("pdf-lib").PDFDict;
          if (names(image.get(PDFName.of("Subtype"))) === "/Image")
            images.push({
              width: Number(names(image.get(PDFName.of("Width")))),
              height: Number(names(image.get(PDFName.of("Height")))),
              colorSpace: names(image.get(PDFName.of("ColorSpace"))),
              filter: names(image.get(PDFName.of("Filter"))),
              page: i + 1,
            });
          else
            resources(
              image.lookupMaybe(PDFName.of("Resources"), PDFDict),
              depth + 1,
            );
        }
    }
    resources(pdf.getPage(i).node.Resources());
  }
  const source = await openBrowserPdf(file);
  try {
    const metadata = await source.pdf.getMetadata(),
      attachments = await source.pdf.getAttachments(),
      outline = await source.pdf.getOutline(),
      fields = await readPdfForm(file);
    const pages = [];
    for (let i = 1; i <= source.pdf.numPages; i++) {
      const page = await source.pdf.getPage(i);
      const text = await page.getTextContent();
      const words = text.items
        .filter(
          (item): item is import("pdfjs-dist/types/src/display/api").TextItem =>
            "str" in item,
        )
        .map((item) => item.str)
        .join(" ");
      const annotations = await page.getAnnotations();
      pages.push({
        page: i,
        mediaBox: pdf.getPage(i - 1).getMediaBox(),
        cropBox: pdf.getPage(i - 1).getCropBox(),
        rotation: page.rotate,
        userUnit: page.userUnit,
        wordCount: words.trim() ? words.trim().split(/\s+/).length : 0,
        characters: words.length,
        annotations: annotations.map((a) => ({
          type: String(a.subtype || a.annotationType),
          field: a.fieldName || undefined,
        })),
      });
      page.cleanup();
    }
    let attachmentTotal = 0;
    const embedded: { name: string; size: number; bytes: Uint8Array }[] = [];
    for (const [name, attachment] of attachments || []) {
      const bytes = await source.pdf.getAttachmentContent(name);
      if (!bytes) continue;
      attachmentTotal += bytes.length;
      if (attachmentTotal > 25_000_000)
        throw new Error("Embedded files exceed the 25 MB extraction limit.");
      embedded.push({
        name: attachment.filename || name,
        size: bytes.length,
        bytes,
      });
    }
    return {
      name: file.name,
      bytes: file.size,
      version:
        new TextDecoder()
          .decode(await file.slice(0, 1024).arrayBuffer())
          .match(/%PDF-(\d\.\d)/)?.[1] || "",
      pageCount: pdf.getPageCount(),
      title: pdf.getTitle() || "",
      author: pdf.getAuthor() || "",
      subject: pdf.getSubject() || "",
      keywords: pdf.getKeywords() || "",
      creator: pdf.getCreator() || "",
      producer: pdf.getProducer() || "",
      created: pdf.getCreationDate()?.toISOString(),
      modified: pdf.getModificationDate()?.toISOString(),
      objectCount: pdf.context.enumerateIndirectObjects().length,
      metadata: metadata.info,
      xmp: metadata.metadata?.getRaw() || null,
      pages,
      fonts,
      images,
      formFields: fields.map(({ name, type, readOnly }) => ({
        name,
        type,
        readOnly,
      })),
      attachmentCount: embedded.length,
      attachments: embedded,
      bookmarkCount: outline?.length || 0,
    };
  } finally {
    await source.close();
  }
}
export async function updatePdfMetadata(
  file: File,
  values: { title: string; author: string; subject: string; keywords: string },
) {
  const [pdf] = await loadPdfFiles([file]);
  const { PDFName } = await import("pdf-lib/dist/pdf-lib.esm.js");
  pdf.catalog.delete(PDFName.of("Metadata"));
  pdf.setTitle(values.title.slice(0, 1000));
  pdf.setAuthor(values.author.slice(0, 1000));
  pdf.setSubject(values.subject.slice(0, 1000));
  pdf.setKeywords(
    values.keywords
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean)
      .slice(0, 50),
  );
  return pdf.save();
}
