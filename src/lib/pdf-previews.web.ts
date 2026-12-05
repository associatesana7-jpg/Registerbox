import type {
  PDFDocumentLoadingTask,
  PDFWorker,
} from "pdfjs-dist/types/src/display/api";
import type { PdfPageChoice } from "./pdf-workspace";
const cancelled = () => new DOMException("Preview cancelled", "AbortError");

// One document cache and worker per file selection, with two bounded render jobs.
export function createPdfPreviewSession(files: readonly File[]) {
  let disposed = false;
  let owners = 0;
  let active = 0;
  let worker: PDFWorker | undefined;
  let library:
    Promise<typeof import("pdfjs-dist/legacy/build/pdf.mjs")> | undefined;
  const documents = new Map<
    number,
    Promise<import("pdfjs-dist/types/src/display/api").PDFDocumentProxy>
  >();
  const tasks = new Set<PDFDocumentLoadingTask>();
  const queue: {
    run: () => Promise<void>;
    resolve: () => void;
    reject: (error: unknown) => void;
  }[] = [];
  function pump() {
    while (!disposed && active < 2 && queue.length) {
      const job = queue.shift()!;
      active++;
      Promise.resolve()
        .then(job.run)
        .then(job.resolve, job.reject)
        .finally(() => {
          active--;
          pump();
        });
    }
  }
  async function documentFor(source: number) {
    if (disposed || !files[source]) throw cancelled();
    let document = documents.get(source);
    if (!document) {
      document = (async () => {
        library ??= import("pdfjs-dist/legacy/build/pdf.mjs");
        const pdfjs = await library;
        if (disposed) throw cancelled();
        pdfjs.GlobalWorkerOptions.workerSrc =
          "/vendor/pdfjs/pdf.worker.min.mjs";
        worker ??= pdfjs.PDFWorker.create({
          name: "registerbox-page-previews",
        });
        const data = new Uint8Array(await files[source].arrayBuffer());
        if (disposed) throw cancelled();
        const task = pdfjs.getDocument({
          data,
          worker,
          cMapUrl: "/vendor/pdfjs/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/vendor/pdfjs/standard_fonts/",
          wasmUrl: "/vendor/pdfjs/wasm/",
          iccUrl: "/vendor/pdfjs/iccs/",
          maxImageSize: 24_000_000,
        });
        tasks.add(task);
        return task.promise;
      })();
      documents.set(source, document);
    }
    return document;
  }
  function destroy() {
    if (disposed) return;
    disposed = true;
    queue.splice(0).forEach((job) => job.reject(cancelled()));
    const pending = [...tasks].map((task) => task.destroy().catch(() => {}));
    void Promise.allSettled(pending).then(() => worker?.destroy());
    tasks.clear();
    documents.clear();
  }
  return {
    retain() {
      owners++;
      return () => {
        owners--;
        queueMicrotask(() => {
          if (!owners) destroy();
        });
      };
    },
    async pageInfo(source: number, index: number) {
      const pdf = await documentFor(source),
        page = await pdf.getPage(index + 1),
        viewport = page.getViewport({ scale: 1 });
      const annotations = await page.getAnnotations();
      return {
        width: viewport.width,
        height: viewport.height,
        rotation: page.rotate,
        pageCount: pdf.numPages,
        widgets: annotations
          .filter((annotation) => annotation.fieldName && annotation.rect)
          .map((annotation) => {
            const a = viewport.convertToViewportPoint(
                annotation.rect[0],
                annotation.rect[1],
              ),
              b = viewport.convertToViewportPoint(
                annotation.rect[2],
                annotation.rect[3],
              );
            const bounds = [...a, ...b];
            return {
              id: String(annotation.id),
              name: String(annotation.fieldName),
              value: String(
                annotation.buttonValue || annotation.exportValue || "",
              ),
              x: Math.min(bounds[0], bounds[2]) / viewport.width,
              y: Math.min(bounds[1], bounds[3]) / viewport.height,
              w: Math.abs(bounds[0] - bounds[2]) / viewport.width,
              h: Math.abs(bounds[1] - bounds[3]) / viewport.height,
            };
          }),
      };
    },
    render(
      choice: PdfPageChoice,
      canvas: HTMLCanvasElement,
      signal: AbortSignal,
      large = false,
    ) {
      return new Promise<void>((resolve, reject) => {
        if (disposed || signal.aborted) {
          reject(cancelled());
          return;
        }
        queue.push({
          resolve,
          reject,
          run: async () => {
            if (disposed || signal.aborted) throw cancelled();
            const pdf = await documentFor(choice.source);
            if (disposed || signal.aborted) throw cancelled();
            const page = await pdf.getPage(choice.page + 1);
            const natural = page.getViewport({
              scale: 1,
              rotation: (page.rotate + choice.rotation) % 360,
            });
            const ratio = Math.min(window.devicePixelRatio || 1, 2);
            const scale =
              Math.min(
                (large ? 700 : 240) / natural.width,
                (large ? 900 : 190) / natural.height,
              ) * ratio;
            const viewport = page.getViewport({
              scale,
              rotation: natural.rotation,
            });
            const context = canvas.getContext("2d");
            if (!context || disposed || signal.aborted) throw cancelled();
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            const render = page.render({
              canvas,
              canvasContext: context,
              viewport,
              background: "rgb(255,255,255)",
            });
            const abort = () => render.cancel();
            signal.addEventListener("abort", abort, { once: true });
            try {
              await render.promise;
              if (disposed || signal.aborted) throw cancelled();
            } finally {
              signal.removeEventListener("abort", abort);
              page.cleanup();
            }
          },
        });
        pump();
      });
    },
  };
}
export type PdfPreviewSession = ReturnType<typeof createPdfPreviewSession>;
