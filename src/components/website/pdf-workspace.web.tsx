import { Link, router, type Href } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { zipSync } from "fflate";
import {
  loadPdfFiles,
  buildPdf,
  compressPdf,
  type PdfPageChoice,
} from "@/lib/pdf-workspace";
import {
  PDF_TOOLS,
  ADVANCED_PDF_TOOLS,
  type PdfAction,
} from "@/lib/pdf-tool-content";
import { takeToolFiles, queueToolFiles } from "@/lib/tool-upload.web";
import { ToolsShell } from "./tools-shell.web";
import { PdfToolSeo, PdfToolGuide } from "./pdf-tool-discovery.web";
import { pdfToolPath } from "@/lib/pdf-tool-routes";
import { createPdfPreviewSession } from "@/lib/pdf-previews.web";
import { reorderPdfPages } from "@/lib/pdf-page-order";
import { PdfPageThumbnail, PdfPageDialog } from "./pdf-page-preview.web";
type Page = PdfPageChoice & { key: number };
export default function PdfWorkspace({
  initialTool,
}: {
  initialTool?: string;
}) {
  const initial = PDF_TOOLS.some((t) => t.id === initialTool)
    ? (initialTool as PdfAction)
    : "organise";
  const [action, setAction] = useState<PdfAction>(initial);
  const currentAction = useRef<PdfAction>(initial);
  const [files, setFiles] = useState<File[]>([]);
  const [pages, setPages] = useState<Page[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [dragPage, setDragPage] = useState<number | null>(null);
  const [dropPage, setDropPage] = useState<number | null>(null);
  const [previewPage, setPreviewPage] = useState<number | null>(null);
  const previews = useMemo(() => createPdfPreviewSession(files), [files]);
  useEffect(() => previews.retain(), [previews]);
  const enlargedPage = pages.find((page) => page.key === previewPage);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    url: string;
    name: string;
    size: number;
    note?: string;
  } | null>(null);
  const [text, setText] = useState("CONFIDENTIAL");
  const [margin, setMargin] = useState(18);
  const [quality, setQuality] = useState(0.65);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  const serial = useRef(0);
  const running = useRef(false);
  const mounted = useRef(true);
  const [preview, setPreview] = useState("");
  const info = PDF_TOOLS.find((t) => t.id === action)!;
  const openFiles = useCallback(async (next: File[]) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    setProgress("Opening your PDFs…");
    setResult(null);
    try {
      const docs = await loadPdfFiles(next);
      if (!mounted.current) return;
      const choices = docs.flatMap((d, source) =>
        d.getPageIndices().map((page) => ({
          source,
          page,
          rotation: 0,
          key: serial.current++,
        })),
      );
      setPreviewPage(null);
      setDragPage(null);
      setDropPage(null);
      setFiles(next);
      setPages(
        currentAction.current === "reverse" ? [...choices].reverse() : choices,
      );
      setSelected(choices.map((p) => p.key));
      urls.current.forEach((u) => URL.revokeObjectURL(u));
      urls.current = [];
      const u = URL.createObjectURL(next[0]);
      urls.current.push(u);
      setPreview(u);
      try {
        const old = JSON.parse(
          localStorage.getItem("rb-pdf-recent") || "[]",
        ) as { name: string; date: string }[];
        localStorage.setItem(
          "rb-pdf-recent",
          JSON.stringify(
            [
              ...next.map((f) => ({
                name: f.name,
                date: new Date().toLocaleDateString("en-IN"),
              })),
              ...old,
            ].slice(0, 8),
          ),
        );
      } catch {}
    } catch (e) {
      if (mounted.current)
        setError(e instanceof Error ? e.message : "Could not open this file.");
    } finally {
      running.current = false;
      if (mounted.current) {
        setBusy(false);
        setProgress("");
      }
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    const frame = requestAnimationFrame(() => {
      const pending = takeToolFiles();
      if (pending.length) void openFiles(pending);
    });
    return () => {
      cancelAnimationFrame(frame);
      mounted.current = false;
      urls.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [openFiles]);
  function edit(next: Page[]) {
    setPages(next);
    setResult(null);
  }
  function move(index: number, offset: number) {
    const next = [...pages];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    edit(next);
  }
  async function run() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    setResult(null);
    setProgress("Preparing your download…");
    try {
      const chosen = pages.filter((p) => selected.includes(p.key));
      if (!chosen.length) throw new Error("Select at least one page.");
      let output: Uint8Array;
      let note: string | undefined;
      let name = `registerbox-${action}.pdf`;
      if (action === "split") {
        const entries: Record<string, Uint8Array> = {};
        let totalOutputBytes = 0;
        for (let i = 0; i < chosen.length; i++) {
          setProgress(`Saving page ${i + 1} of ${chosen.length}…`);
          entries[`page-${i + 1}.pdf`] = await buildPdf(
            files,
            [chosen[i]],
            "extract",
          );
          totalOutputBytes += entries[`page-${i + 1}.pdf`].byteLength;
          if (totalOutputBytes > 100_000_000)
            throw new Error("Split output exceeds 100 MB. Select fewer pages.");
          await new Promise((resolve) => window.setTimeout(resolve, 0));
        }
        output = zipSync(entries);
        name = "registerbox-pages.zip";
      } else if (action === "compress") {
        if (files.length !== 1)
          throw new Error("Compress one PDF at a time. Choose a single file.");
        const compressed = await compressPdf(
          files,
          chosen,
          quality,
          setProgress,
        );
        output = compressed.bytes;
        note = compressed.message;
      } else {
        // The Reverse workflow already shows the reversed order in the page grid.
        output = await buildPdf(
          files,
          chosen,
          action === "reverse" ? "organise" : action,
          text,
          margin,
        );
      }
      if (output.byteLength > 100_000_000)
        throw new Error("Output exceeds 100 MB. Try fewer pages.");
      if (!mounted.current) return;
      const blob = new Blob([new Uint8Array(output)], {
        type: name.endsWith(".zip") ? "application/zip" : "application/pdf",
      });
      const url = URL.createObjectURL(blob);
      urls.current.push(url);
      setResult({ url, name, size: blob.size, note });
    } catch (e) {
      if (mounted.current)
        setError(
          e instanceof Error ? e.message : "Could not process this document.",
        );
    } finally {
      running.current = false;
      if (mounted.current) {
        setBusy(false);
        setProgress("");
      }
    }
  }
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result],
  );
  const size = (bytes: number) =>
    bytes < 1_000_000
      ? `${Math.max(1, Math.round(bytes / 1000))} KB`
      : `${(bytes / 1_000_000).toFixed(2)} MB`;
  return (
    <ToolsShell title="PDF workspace">
      <PdfToolSeo id={initial} />
      <div className="tk-studio-heading">
        <Link href="/tools">← All tools</Link>
        <span className="tk-kicker">PDF · LOCAL PROCESSING</span>
        <h1>{info.name}</h1>
        <p>{info.detail} Your source files stay unchanged.</p>
      </div>
      <div className="tk-mode-list" aria-label="PDF tools">
        {PDF_TOOLS.map((t) => (
          <button
            disabled={busy}
            aria-pressed={action === t.id}
            key={t.id}
            onClick={() => {
              if (t.id === "split") {
                queueToolFiles(files);
                router.push(pdfToolPath("split") as Href);
                return;
              }
              if (t.id === "reverse") edit([...pages].reverse());
              currentAction.current = t.id;
              setAction(t.id);
              setResult(null);
              setError("");
            }}
          >
            {t.icon} {t.name}
          </button>
        ))}
        <Link href="/tools/pdf-converter">⇄ Convert formats ↗</Link>
      </div>
      <details className="tk-more-pdf">
        <summary>PDF editor, passwords, comparison and more →</summary>
        <div className="tk-mode-list">
          {ADVANCED_PDF_TOOLS.map((tool) => (
            <button
              key={tool.id}
              onClick={() => {
                queueToolFiles(files);
                router.push(pdfToolPath(tool.id) as Href);
              }}
            >
              {tool.name} ↗
            </button>
          ))}
        </div>
      </details>
      <section
        className={`tk-studio-upload ${drag ? "dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void openFiles(Array.from(e.dataTransfer.files));
        }}
      >
        <span className="tk-icon coral">↑</span>
        <div>
          <h2>
            {files.length
              ? `${files.length} PDF${files.length > 1 ? "s" : ""} · ${pages.length} output pages`
              : "Drop your PDFs to begin."}
          </h2>
          <p>
            Up to 20 files · 25 MB combined · 100 source pages · Unencrypted
            PDFs
          </p>
        </div>
        <button
          className="tk-primary"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {files.length ? "Choose new files" : "Choose files"}
        </button>
        <input
          ref={input}
          hidden
          type="file"
          multiple
          accept=".pdf,application/pdf"
          onChange={(e) => {
            void openFiles(Array.from(e.target.files || []));
            e.target.value = "";
          }}
        />
      </section>
      {files.length > 0 && (
        <div className="tk-studio-layout">
          <section>
            <div className="tk-section-title">
              <h2>Your pages</h2>
              <hr />
              <span>
                {selected.filter((k) => pages.some((p) => p.key === k)).length}{" "}
                selected
              </span>
            </div>
            <div className="tk-page-actions">
              <button
                disabled={busy}
                onClick={() => {
                  setSelected(pages.map((p) => p.key));
                  setResult(null);
                }}
              >
                Select all
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  setSelected([]);
                  setResult(null);
                }}
              >
                Select none
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  setSelected(
                    pages.filter((_, i) => i % 2 === 0).map((p) => p.key),
                  );
                  setResult(null);
                }}
              >
                Odd pages
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  setSelected(
                    pages.filter((_, i) => i % 2 === 1).map((p) => p.key),
                  );
                  setResult(null);
                }}
              >
                Even pages
              </button>
              <button
                disabled={busy}
                onClick={() => edit([...pages].reverse())}
              >
                Reverse order
              </button>
              <button
                disabled={
                  busy || !selected.length || selected.length === pages.length
                }
                onClick={() => {
                  edit(pages.filter((p) => !selected.includes(p.key)));
                  setSelected(
                    pages
                      .filter((p) => !selected.includes(p.key))
                      .map((p) => p.key),
                  );
                }}
              >
                Delete selected
              </button>
            </div>
            <p className="tk-fine">
              Checked pages are included in the download, in the order below.
              Drag page cards to reorder, or use the arrow buttons. Open a page
              preview to check its content. Stamps and crop changes appear in
              the download.
            </p>
            <div className="tk-pages">
              {pages.map((p, i) => (
                <article
                  className={`tk-page ${selected.includes(p.key) ? "checked" : ""} ${dragPage === p.key ? "is-dragging" : ""} ${dropPage === p.key && dragPage !== p.key ? "is-drop-target" : ""}`}
                  key={p.key}
                  draggable={!busy}
                  onDragStart={(event) => {
                    const target = event.target as HTMLElement;
                    if (
                      busy ||
                      (target.closest("button,input,label") &&
                        !target.closest("[data-page-grip]"))
                    ) {
                      event.preventDefault();
                      return;
                    }
                    event.dataTransfer.setData(
                      "application/x-registerbox-page",
                      String(p.key),
                    );
                    event.dataTransfer.effectAllowed = "move";
                    setDragPage(p.key);
                  }}
                  onDragOver={(event) => {
                    if (
                      !busy &&
                      event.dataTransfer.types.includes(
                        "application/x-registerbox-page",
                      )
                    ) {
                      event.preventDefault();
                      event.dataTransfer.dropEffect = "move";
                      setDropPage(p.key);
                      const container = event.currentTarget.closest(".tk-app");
                      if (container) {
                        const bounds = container.getBoundingClientRect();
                        if (event.clientY > bounds.bottom - 70)
                          container.scrollBy({ top: 22, behavior: "instant" });
                        else if (event.clientY < bounds.top + 140)
                          container.scrollBy({ top: -22, behavior: "instant" });
                      }
                    }
                  }}
                  onDrop={(event) => {
                    if (
                      !event.dataTransfer.types.includes(
                        "application/x-registerbox-page",
                      )
                    )
                      return;
                    event.preventDefault();
                    const source = Number(
                      event.dataTransfer.getData(
                        "application/x-registerbox-page",
                      ),
                    );
                    if (!busy && Number.isInteger(source))
                      edit(reorderPdfPages(pages, source, p.key));
                    setDragPage(null);
                    setDropPage(null);
                  }}
                  onDragEnd={() => {
                    setDragPage(null);
                    setDropPage(null);
                  }}
                >
                  <label>
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={selected.includes(p.key)}
                      onChange={() => {
                        setSelected(
                          selected.includes(p.key)
                            ? selected.filter((k) => k !== p.key)
                            : [...selected, p.key],
                        );
                        setResult(null);
                      }}
                    />
                    <span>Output {i + 1}</span>
                  </label>
                  <span
                    className="tk-page-grip"
                    data-page-grip
                    aria-hidden="true"
                    title="Drag to reorder"
                  >
                    ⠿
                  </span>
                  <PdfPageThumbnail
                    session={previews}
                    choice={p}
                    label={`Source page ${p.page + 1} of ${files[p.source]?.name}; rotated ${p.rotation} degrees`}
                  />
                  <button
                    className="tk-enlarge-page"
                    disabled={busy}
                    onClick={() => setPreviewPage(p.key)}
                    aria-label={`Preview output page ${i + 1}`}
                  >
                    Preview page ↗
                  </button>
                  <p title={files[p.source]?.name}>{files[p.source]?.name}</p>
                  <small>
                    Source page {p.page + 1} · +{p.rotation}°
                  </small>
                  <div className="tk-page-buttons">
                    <button
                      disabled={busy || i === 0}
                      aria-label={`Move output page ${i + 1} earlier`}
                      onClick={() => move(i, -1)}
                    >
                      ←
                    </button>
                    <button
                      disabled={busy}
                      aria-label={`Rotate output page ${i + 1}`}
                      onClick={() =>
                        edit(
                          pages.map((x) =>
                            x.key === p.key
                              ? { ...x, rotation: (x.rotation + 90) % 360 }
                              : x,
                          ),
                        )
                      }
                    >
                      ↻
                    </button>
                    <button
                      disabled={busy || pages.length >= 200}
                      aria-label={`Duplicate output page ${i + 1}`}
                      onClick={() => {
                        const copy = { ...p, key: serial.current++ };
                        const next = [...pages];
                        next.splice(i + 1, 0, copy);
                        edit(next);
                        setSelected([...selected, copy.key]);
                      }}
                    >
                      ＋
                    </button>
                    <button
                      disabled={busy || i === pages.length - 1}
                      aria-label={`Move output page ${i + 1} later`}
                      onClick={() => move(i, 1)}
                    >
                      →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <aside className="tk-output">
            <h2>Finish your PDF</h2>
            {action === "watermark" && (
              <label>
                Watermark text
                <input
                  maxLength={80}
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    setResult(null);
                  }}
                />
                <small>Latin letters and numbers · 80 characters</small>
              </label>
            )}
            {action === "crop" && (
              <label>
                Trim each edge (PDF points)
                <input
                  type="number"
                  min="0"
                  max="200"
                  value={margin}
                  onChange={(e) => {
                    setMargin(Number(e.target.value));
                    setResult(null);
                  }}
                />
                <small>
                  72 points = 1 inch. Cropping hides content; it does not
                  securely remove it.
                </small>
              </label>
            )}
            {action === "compress" && (
              <>
                <label>
                  Image quality: {Math.round(quality * 100)}%
                  <input
                    type="range"
                    min=".3"
                    max=".9"
                    step=".05"
                    value={quality}
                    onChange={(e) => {
                      setQuality(Number(e.target.value));
                      setResult(null);
                    }}
                  />
                </label>
                <p className="tk-notice">
                  Creates an image-only copy only when it is smaller. That copy
                  loses selectable text, links, forms, accessibility tags and
                  digital signatures. If rasterising would increase size, your
                  original or edited pages are kept without rasterising.
                </p>
              </>
            )}
            {action === "flatten" && (
              <p className="tk-notice">
                Flattens all existing form fields in one document. Page
                selection and edits are not applied in this mode. Dynamic XFA
                forms are unsupported.
              </p>
            )}
            {action === "metadata" && (
              <p className="tk-notice">
                Removes document Info and XMP. This is not full anonymisation:
                visible content, comments and embedded data can still identify a
                document.
              </p>
            )}
            <p>
              {action === "split"
                ? "Download a ZIP containing one PDF for each checked page."
                : action === "flatten"
                  ? "Download the full document with form values made permanent."
                  : "Download checked pages in the order shown."}
            </p>
            <p className="tk-fine">
              Page edits can remove form interactivity or invalidate digital
              signatures. Check the downloaded copy before sharing.
            </p>
            <button
              className="tk-primary"
              disabled={busy || !selected.length}
              onClick={() => void run()}
            >
              {busy
                ? "Working…"
                : action === "split"
                  ? "Create separate PDFs"
                  : "Create PDF"}{" "}
              <span>↓</span>
            </button>
            <div role="status" aria-live="polite">
              {busy && <p>{progress}</p>}
            </div>
            {result && (
              <div className="tk-result" role="status">
                <h3>Your download is ready.</h3>
                {result.note && <p className="tk-notice">{result.note}</p>}
                <p>
                  Original {size(files.reduce((n, f) => n + f.size, 0))}
                  <br />
                  Output {size(result.size)}
                </p>
                <a
                  className="tk-primary"
                  href={result.url}
                  download={result.name}
                >
                  Download {result.name.endsWith(".zip") ? "ZIP" : "PDF"} ↓
                </a>
                {!result.name.endsWith(".zip") && (
                  <a href={result.url} target="_blank" rel="noreferrer">
                    Review output ↗
                  </a>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
      {error && (
        <p className="tk-error" role="alert">
          {error}
        </p>
      )}
      {preview && (
        <details className="tk-source-preview">
          <summary>Preview original PDF · {files[0]?.name}</summary>
          <iframe src={preview} title="Original PDF preview" />
          <p>Preview unavailable? Open the original file in your PDF reader.</p>
        </details>
      )}
      {enlargedPage && (
        <PdfPageDialog
          session={previews}
          choice={enlargedPage}
          label={`Source page ${enlargedPage.page + 1} · ${files[enlargedPage.source]?.name}`}
          close={() => setPreviewPage(null)}
        />
      )}
      <section className="tk-help">
        <h2>Simple files. Clear limits.</h2>
        <p>
          These tools process PDF files on your device. They do not upload
          document contents. Recent history stores file names and dates only.
          Password tools and secure redaction are available in the advanced
          toolbox. Visual signing does not provide certificate-based digital
          signing.
        </p>
        <p>
          Need another format?{" "}
          <Link href="/tools/pdf-converter">
            Convert Word, Excel, images and PDFs →
          </Link>
        </p>
        <p>
          Built with{" "}
          <a href="https://pdf-lib.js.org/" target="_blank" rel="noreferrer">
            PDF-Lib
          </a>{" "}
          and{" "}
          <a
            href="https://mozilla.github.io/pdf.js/"
            target="_blank"
            rel="noreferrer"
          >
            Mozilla PDF.js
          </a>
          .
        </p>
      </section>
      <PdfToolGuide id={initial} />
    </ToolsShell>
  );
}
