import { router, type Href } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { pdfToolPath } from "@/lib/pdf-tool-routes";
import { queueToolFiles } from "@/lib/tool-upload.web";
import type { PdfAction, AdvancedPdfAction } from "@/lib/pdf-tool-content";
const actions: {
  id: PdfAction | AdvancedPdfAction;
  name: string;
  detail: string;
  icon: string;
}[] = [
  {
    id: "organise",
    name: "Open in PDF Studio",
    detail: "Arrange, rotate and organise",
    icon: "▤",
  },
  {
    id: "editor",
    name: "Edit in PDF Editor",
    detail: "Text, images, signatures and forms",
    icon: "✎",
  },
  { id: "merge", name: "Merge", detail: "Combine PDF files", icon: "▱" },
  { id: "split", name: "Split", detail: "Save pages separately", icon: "✂" },
  {
    id: "extract",
    name: "Extract pages",
    detail: "Keep just the pages you need",
    icon: "↗",
  },
  {
    id: "compress",
    name: "Compress",
    detail: "Create a smaller image-based copy",
    icon: "↙",
  },
];
type Detected = {
  files: File[];
  pages: number | null;
  encrypted?: boolean;
  version: string;
  bytes: number;
};
function size(bytes: number) {
  return bytes < 1_000_000
    ? `${Math.max(1, Math.round(bytes / 1000))} KB`
    : `${(bytes / 1_000_000).toFixed(2)} MB`;
}
export function PdfDrop() {
  const [detected, setDetected] = useState<Detected | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const [view, setView] = useState(false);
  const [preview, setPreview] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const sequence = useRef(0);
  useEffect(
    () => () => {
      sequence.current++;
    },
    [],
  );
  useEffect(() => {
    if (detected) panel.current?.focus({ preventScroll: true });
  }, [detected]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  async function detect(files: File[]) {
    if (!files.length) return;
    const request = ++sequence.current;
    setError("");
    setBusy(true);
    setDetected(null);
    setView(false);
    setPreview("");
    try {
      if (files.some((f) => !f.name.toLowerCase().endsWith(".pdf")))
        throw new Error(
          "Choose PDFs here. For images or Office files, use the PDF & Office converter.",
        );
      const { loadPdfFiles } = await import("@/lib/pdf-workspace");
      if (
        files.length > 20 ||
        files.reduce((n, f) => n + f.size, 0) > 25_000_000
      )
        throw new Error("Choose up to 20 files and 25 MB combined.");
      let pages: number | null = null;
      let encrypted = false;
      try {
        const docs = await loadPdfFiles(files);
        pages = docs.reduce((n, d) => n + d.getPageCount(), 0);
      } catch (originalError) {
        if (files.length !== 1) throw originalError;
        const { runPdfSecurity } = await import("@/lib/pdf-security.web");
        const inspected = await runPdfSecurity(files[0], "inspect");
        if (!inspected.result?.encrypted) throw originalError;
        encrypted = true;
        pages = inspected.result.pageCount ?? null;
      }
      const header = new TextDecoder().decode(
        await files[0].slice(0, 1024).arrayBuffer(),
      );
      if (request !== sequence.current) return;
      setDetected({
        files,
        pages,
        encrypted,
        version: header.match(/%PDF-(\d\.\d)/)?.[1] || "",
        bytes: files.reduce((n, f) => n + f.size, 0),
      });
    } catch (e) {
      if (request === sequence.current)
        setError(e instanceof Error ? e.message : "Could not open this PDF.");
    } finally {
      if (request === sequence.current) setBusy(false);
    }
  }
  function reset() {
    sequence.current++;
    setDetected(null);
    setView(false);
    setPreview("");
    setError("");
    setBusy(false);
    panel.current?.focus({ preventScroll: true });
  }
  function open(action: PdfAction | AdvancedPdfAction) {
    if (!detected) return;
    queueToolFiles(detected.files);
    router.push(pdfToolPath(action) as Href);
  }
  function showPreview() {
    if (!detected) return;
    setView(true);
    if (!preview) setPreview(URL.createObjectURL(detected.files[0]));
  }
  return (
    <div className="tk-drop-wrap">
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept=".pdf,application/pdf"
        onChange={(e) => {
          void detect(Array.from(e.target.files || []));
          e.target.value = "";
        }}
      />
      <div
        ref={panel}
        tabIndex={-1}
        aria-label={detected ? "PDF detected. Choose a tool." : "Drop PDFs"}
        className={`${detected ? "tk-detected" : "tk-drop"} ${drag ? "dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={(e) => {
          if (
            !(e.relatedTarget instanceof Node) ||
            !e.currentTarget.contains(e.relatedTarget)
          )
            setDrag(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void detect(Array.from(e.dataTransfer.files));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target === e.currentTarget && detected) {
            e.preventDefault();
            open(
              detected.encrypted
                ? "unlock"
                : detected.files.length > 1
                  ? "merge"
                  : "organise",
            );
          }
        }}
      >
        {detected ? (
          <>
            <div className="tk-detected-file">
              <div className="tk-detected-header">
                <span>PDF{detected.files.length > 1 ? "s" : ""} detected</span>
                <button aria-label="Remove selected PDFs" onClick={reset}>
                  ×
                </button>
              </div>
              <h2>
                {detected.files.length === 1
                  ? detected.files[0].name
                  : `${detected.files.length} PDF files`}
              </h2>
              <p className="tk-file-facts">
                {detected.files.length === 1 && detected.version
                  ? `PDF ${detected.version} · `
                  : ""}
                {size(detected.bytes)}
              </p>
              <p className="tk-file-facts">
                {detected.encrypted
                  ? "Encrypted PDF · unlock to edit"
                  : `${detected.pages} page${detected.pages === 1 ? "" : "s"} total`}
              </p>
              {detected.files.length > 1 && (
                <ul>
                  {detected.files.map((f, i) => (
                    <li key={i}>
                      {f.name}
                      <small>{size(f.size)}</small>
                    </li>
                  ))}
                </ul>
              )}
              <button
                className="tk-change-file"
                onClick={() => input.current?.click()}
              >
                Choose different files
              </button>
              <p className="tk-file-private">
                <i />
                Read by this tab only.
                <br />
                Files are not uploaded.
              </p>
            </div>
            <div className="tk-detected-actions">
              <h3>Open with</h3>
              {(detected.encrypted
                ? [
                    {
                      id: "unlock" as const,
                      name: "Unlock PDF",
                      detail: "Open with the password you know",
                      icon: "⚿",
                    },
                    null,
                    {
                      id: "change-password" as const,
                      name: "Change password",
                      detail: "Replace a known password",
                      icon: "▣",
                    },
                  ]
                : [actions[0], actions[1], null, ...actions.slice(2)]
              ).map((action, index) =>
                action ? (
                  <button
                    key={action.id}
                    className={index === 0 ? "is-primary" : ""}
                    onClick={() => open(action.id)}
                  >
                    <span className="tk-icon coral">{action.icon}</span>
                    <span>
                      <strong>{action.name}</strong>
                      <small>{action.detail}</small>
                    </span>
                    <span aria-hidden="true">{index === 0 ? "↵" : "→"}</span>
                  </button>
                ) : (
                  <button key="view" onClick={showPreview}>
                    <span className="tk-icon coral">▣</span>
                    <span>
                      <strong>View</strong>
                      <small>Preview the original PDF</small>
                    </span>
                    <span aria-hidden="true">→</span>
                  </button>
                ),
              )}
            </div>
          </>
        ) : (
          <>
            <span className="tk-plus">＋</span>
            <span className="tk-drop-tag">PDF quick start</span>
            <h2>{busy ? "Reading your PDFs…" : "Drop your PDFs here."}</h2>
            <p>
              {busy
                ? "Checking the files on your device."
                : "We’ll detect your file. You choose the tool."}
            </p>
            <div className="tk-drop-actions">
              <button
                className="tk-primary"
                disabled={busy}
                onClick={() => input.current?.click()}
              >
                Choose files ↗
              </button>
              <span>
                <i />
                PDFs stay on this device
              </span>
            </div>
            <small>Up to 25 MB combined · 100 pages</small>
            <span role="status" className="tk-fine">
              {busy ? "Reading PDF details…" : ""}
            </span>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="tk-error">
          {error}
        </p>
      )}
      {view && preview && (
        <section className="tk-drop-preview">
          <div>
            <h3>Original PDF · {detected?.files[0].name}</h3>
            <button
              onClick={() => setView(false)}
              aria-label="Close PDF preview"
            >
              ×
            </button>
          </div>
          <iframe src={preview} title="Detected PDF preview" />
          <a href={preview} target="_blank" rel="noreferrer">
            Open original PDF in a new tab ↗
          </a>
        </section>
      )}
    </div>
  );
}
