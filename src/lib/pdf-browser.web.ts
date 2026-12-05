export async function openBrowserPdf(file: File | Uint8Array) {
  const data =
    file instanceof Uint8Array
      ? new Uint8Array(file)
      : new Uint8Array(await file.arrayBuffer());
  if (!data.length || data.length > 100_000_000)
    throw new Error("The PDF is empty or too large to preview.");
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({
    data,
    cMapUrl: "/vendor/pdfjs/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/vendor/pdfjs/standard_fonts/",
    wasmUrl: "/vendor/pdfjs/wasm/",
    iccUrl: "/vendor/pdfjs/iccs/",
    maxImageSize: 24_000_000,
  });
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 100) throw new Error("Use up to 100 pages.");
    return { pdf, pdfjs, close: () => task.destroy() };
  } catch (error) {
    await task.destroy();
    throw error instanceof Error && error.name === "PasswordException"
      ? new Error("Open this PDF with the Unlock tool first.")
      : error;
  }
}
export function canvasPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Could not export the page image."));
        return;
      }
      void blob
        .arrayBuffer()
        .then((buffer) => resolve(new Uint8Array(buffer)), reject);
    }, "image/png"),
  );
}
