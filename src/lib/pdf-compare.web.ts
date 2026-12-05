import { openBrowserPdf, canvasPng } from "./pdf-browser.web";
export type PdfComparison = {
  page: number;
  leftPresent: boolean;
  rightPresent: boolean;
  leftSize: number[] | null;
  rightSize: number[] | null;
  changedPixels: number;
  totalPixels: number;
  changedPercent: number;
  leftText: string;
  rightText: string;
};
export async function createPdfComparison(files: File[]) {
  if (files.length !== 2 || files.reduce((n, f) => n + f.size, 0) > 25_000_000)
    throw new Error("Choose exactly two PDFs, up to 25 MB combined.");
  const left = await openBrowserPdf(files[0]);
  let right: Awaited<ReturnType<typeof openBrowserPdf>>;
  try {
    right = await openBrowserPdf(files[1]);
  } catch (error) {
    await left.close();
    throw error;
  }
  return {
    count: Math.max(left.pdf.numPages, right.pdf.numPages),
    async compare(index: number, images = true) {
      const pages = await Promise.all(
        [left, right].map(async (source) =>
          index < source.pdf.numPages ? source.pdf.getPage(index + 1) : null,
        ),
      );
      const natural = pages.map((page) => page?.getViewport({ scale: 1 }));
      const width = Math.max(...natural.map((v) => v?.width || 1)),
        height = Math.max(...natural.map((v) => v?.height || 1));
      const scale = Math.min(
        1.5,
        1400 / Math.max(width, height),
        Math.sqrt(1_500_000 / (width * height)),
      );
      const canvases = [
        document.createElement("canvas"),
        document.createElement("canvas"),
      ];
      const texts: string[] = [];
      try {
        for (let i = 0; i < 2; i++) {
          const canvas = canvases[i];
          canvas.width = Math.ceil(width * scale);
          canvas.height = Math.ceil(height * scale);
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (!ctx) throw new Error("Comparison rendering is unavailable.");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          const page = pages[i];
          if (page) {
            await page.render({
              canvas,
              canvasContext: ctx,
              viewport: page.getViewport({ scale }),
              background: "rgb(255,255,255)",
            }).promise;
            const text = await page.getTextContent();
            texts.push(
              text.items
                .filter(
                  (
                    item,
                  ): item is import("pdfjs-dist/types/src/display/api").TextItem =>
                    "str" in item,
                )
                .map((item) => item.str)
                .join(" "),
            );
          } else texts.push("");
        }
        const a = canvases[0]
            .getContext("2d")!
            .getImageData(0, 0, canvases[0].width, canvases[0].height),
          b = canvases[1]
            .getContext("2d")!
            .getImageData(0, 0, canvases[1].width, canvases[1].height);
        const difference = document.createElement("canvas");
        difference.width = a.width;
        difference.height = a.height;
        const ctx = difference.getContext("2d")!;
        const pixels = ctx.createImageData(a.width, a.height);
        let changed = 0;
        for (let i = 0; i < a.data.length; i += 4) {
          const delta = Math.max(
            Math.abs(a.data[i] - b.data[i]),
            Math.abs(a.data[i + 1] - b.data[i + 1]),
            Math.abs(a.data[i + 2] - b.data[i + 2]),
          );
          if (delta > 24) {
            changed++;
            pixels.data[i] = 225;
            pixels.data[i + 1] = 40;
            pixels.data[i + 2] = 50;
          } else {
            const gray = Math.round(
              ((a.data[i] + a.data[i + 1] + a.data[i + 2]) / 3) * 0.25 +
                255 * 0.75,
            );
            pixels.data[i] = gray;
            pixels.data[i + 1] = gray;
            pixels.data[i + 2] = gray;
          }
          pixels.data[i + 3] = 255;
        }
        ctx.putImageData(pixels, 0, 0);
        const total = a.width * a.height;
        const result: PdfComparison = {
          page: index + 1,
          leftPresent: !!pages[0],
          rightPresent: !!pages[1],
          leftSize: natural[0] ? [natural[0].width, natural[0].height] : null,
          rightSize: natural[1] ? [natural[1].width, natural[1].height] : null,
          changedPixels: changed,
          totalPixels: total,
          changedPercent: Math.round((changed / total) * 10000) / 100,
          leftText: texts[0],
          rightText: texts[1],
        };
        const pngs = images
          ? await Promise.all([...canvases, difference].map(canvasPng))
          : [];
        difference.width = 0;
        difference.height = 0;
        return { result, pngs };
      } finally {
        canvases.forEach((canvas) => {
          canvas.width = 0;
          canvas.height = 0;
        });
        pages.forEach((page) => page?.cleanup());
      }
    },
    async close() {
      await Promise.allSettled([left.close(), right.close()]);
    },
  };
}
