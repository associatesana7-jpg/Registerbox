import { useCallback, useEffect, useRef, useState } from "react";
import { createPdfComparison, type PdfComparison } from "@/lib/pdf-compare.web";
type Session = Awaited<ReturnType<typeof createPdfComparison>>;
export default function PdfCompare({
  files,
  output,
}: {
  files: File[];
  output: (
    bytes: Uint8Array,
    name: string,
    note: string,
    mime?: string,
  ) => void;
}) {
  const [page, setPage] = useState(0),
    [count, setCount] = useState(0),
    [mode, setMode] = useState<"side" | "overlay" | "difference" | "blink">(
      "side",
    ),
    [opacity, setOpacity] = useState(0.5),
    [playing, setPlaying] = useState(false),
    [phase, setPhase] = useState(false),
    [result, setResult] = useState<PdfComparison | null>(null),
    [images, setImages] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState(""),
    [error, setError] = useState("");
  const session = useRef<Promise<Session> | null>(null),
    urls = useRef<string[]>([]),
    mounted = useRef(true),
    lock = useRef(false);
  const render = useCallback(async (value: Session, index: number) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const compared = await value.compare(index);
      if (!mounted.current) return;
      const next = compared.pngs.map((bytes) =>
        URL.createObjectURL(
          new Blob([new Uint8Array(bytes)], { type: "image/png" }),
        ),
      );
      urls.current.forEach((url) => URL.revokeObjectURL(url));
      urls.current = next;
      setImages(next);
      setResult(compared.result);
      setPage(index);
    } catch (cause) {
      if (mounted.current)
        setError(cause instanceof Error ? cause.message : "Comparison failed.");
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    const opened = createPdfComparison(files);
    session.current = opened;
    void opened.then(
      (value) => {
        if (mounted.current) {
          setCount(value.count);
          void render(value, 0);
        }
      },
      (cause) => {
        if (mounted.current)
          setError(
            cause instanceof Error ? cause.message : "Could not open the PDFs.",
          );
      },
    );
    return () => {
      mounted.current = false;
      void opened.then((value) => value.close()).catch(() => {});
      urls.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [files, render]);
  useEffect(() => {
    if (mode !== "blink" || !playing) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (media.matches) return;
    const timer = setInterval(() => setPhase((value) => !value), 900);
    const stop = () => {
      if (media.matches) setPlaying(false);
    };
    media.addEventListener("change", stop);
    return () => {
      clearInterval(timer);
      media.removeEventListener("change", stop);
    };
  }, [mode, playing]);
  async function go(index: number) {
    if (session.current) await render(await session.current, index);
  }
  async function report() {
    if (!session.current || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const value = await session.current,
        results = [];
      for (let i = 0; i < value.count; i++) {
        if (!mounted.current) return;
        setStatus(`Comparing page ${i + 1} of ${value.count}…`);
        const { result } = await value.compare(i, false);
        const { leftText, rightText, ...metrics } = result;
        results.push({ ...metrics, textChanged: leftText !== rightText });
      }
      if (!mounted.current) return;
      output(
        new TextEncoder().encode(
          JSON.stringify(
            {
              left: files[0].name,
              right: files[1].name,
              method:
                "Rendered pixel comparison; 24/255 colour threshold. Missing pages are separately flagged. Text changes refer to selectable text only.",
              pages: results,
            },
            null,
            2,
          ),
        ),
        "registerbox-pdf-comparison.json",
        "Comparison report includes per-page visual scores, sizes, missing-page flags and selectable-text change flags.",
        "application/json",
      );
      setStatus("Full comparison report is ready.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not compare these files.",
      );
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function image() {
    if (images[2])
      output(
        new Uint8Array(await (await fetch(images[2])).arrayBuffer()),
        `difference-page-${page + 1}.png`,
        "Red pixels show visual differences above the selected comparison threshold.",
        "image/png",
      );
  }
  return (
    <section className="px-comparison">
      <div className="px-controls">
        <label>
          Page
          <input
            type="number"
            min="1"
            max={count || 1}
            value={page + 1}
            disabled={busy}
            onChange={(e) =>
              void go(
                Math.max(0, Math.min(count - 1, Number(e.target.value) - 1)),
              )
            }
          />
        </label>
        <span>of {count || "…"}</span>
        {(["side", "overlay", "difference", "blink"] as const).map((value) => (
          <button
            key={value}
            aria-pressed={mode === value}
            onClick={() => {
              setMode(value);
              setPlaying(false);
            }}
          >
            {
              {
                side: "Side by side",
                overlay: "Overlay",
                difference: "Difference",
                blink: "Blink",
              }[value]
            }
          </button>
        ))}
        {mode === "overlay" && (
          <label>
            Overlay opacity
            <input
              type="range"
              min="0"
              max="1"
              step=".05"
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
            />
          </label>
        )}
        {mode === "blink" && (
          <button
            onClick={() => {
              if (
                window.matchMedia("(prefers-reduced-motion: reduce)").matches
              ) {
                setError(
                  "Blink is disabled by your reduced-motion setting. Use Overlay or Difference.",
                );
                return;
              }
              setPlaying(!playing);
            }}
          >
            {playing ? "Stop blink" : "Start blink"}
          </button>
        )}
      </div>
      {result && (
        <>
          <p className="px-score">
            <strong>{result.changedPercent}%</strong> of rendered pixels changed
            {!result.leftPresent || !result.rightPresent
              ? " · one document has no corresponding page"
              : ""}
            .{" "}
            {result.leftText === result.rightText
              ? "Selectable text is unchanged."
              : "Selectable text differs."}
          </p>
          <div
            className={`px-compare-stage ${mode === "side" ? "side-by-side" : ""}`}
          >
            {mode === "side" ? (
              <>
                <figure>
                  <figcaption>
                    {files[0].name}
                    {!result.leftPresent ? " — missing page" : ""}
                  </figcaption>
                  <img src={images[0]} alt="First PDF page" />
                </figure>
                <figure>
                  <figcaption>
                    {files[1].name}
                    {!result.rightPresent ? " — missing page" : ""}
                  </figcaption>
                  <img src={images[1]} alt="Second PDF page" />
                </figure>
              </>
            ) : mode === "difference" ? (
              <img
                src={images[2]}
                alt="PDF pixel differences highlighted in red"
              />
            ) : (
              <div className="px-overlay-images">
                <img src={images[0]} alt="First PDF page" />
                <img
                  src={images[1]}
                  alt="Second PDF page overlay"
                  style={{
                    opacity: mode === "overlay" ? opacity : phase ? 1 : 0,
                  }}
                />
              </div>
            )}
          </div>
          <details>
            <summary>Compare selectable text</summary>
            <div className="px-text-comparison">
              <pre>{result.leftText || "No selectable text on this page."}</pre>
              <pre>
                {result.rightText || "No selectable text on this page."}
              </pre>
            </div>
          </details>
        </>
      )}
      <p className="tk-fine">
        Visual scores compare rendered pixels, not meaning. Scanned text is
        compared as an image. Different page sizes and missing pages can produce
        large differences.
      </p>
      <div className="px-controls">
        <button disabled={busy || !images.length} onClick={() => void image()}>
          Download difference PNG
        </button>
        <button
          className="tk-primary"
          disabled={busy || !count}
          onClick={() => void report()}
        >
          Compare all pages & create report
        </button>
      </div>
      <p role="status">{busy ? status || "Rendering comparison…" : status}</p>
      {error && (
        <p className="tk-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
