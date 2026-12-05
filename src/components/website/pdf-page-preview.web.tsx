import { useEffect, useRef, useState } from "react";
import type { PdfPageChoice } from "@/lib/pdf-workspace";
import type { PdfPreviewSession } from "@/lib/pdf-previews.web";

export function PdfPageThumbnail({
  session,
  choice,
  label,
  large = false,
}: {
  session: PdfPreviewSession;
  choice: PdfPageChoice;
  label: string;
  large?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const previous = useRef<Promise<void>>(Promise.resolve());
  const key = `${choice.source}/${choice.page}/${choice.rotation}/${large}`;
  const [result, setResult] = useState<{
    key: string;
    session: PdfPreviewSession;
    error?: string;
  } | null>(null);
  const ready =
    result?.key === key && result.session === session && !result.error;
  const error =
    result?.key === key && result.session === session
      ? result.error
      : undefined;
  const { source, page, rotation } = choice;
  useEffect(() => {
    let live = true;
    let started = false;
    const controller = new AbortController();
    const target = canvas.current;
    function render() {
      if (started || !target) return;
      started = true;
      previous.current = previous.current
        .catch(() => {})
        .then(async () => {
          if (!live) return;
          await session.render(
            { source, page, rotation },
            target!,
            controller.signal,
            large,
          );
        });
      void previous.current.then(
        () => {
          if (live) setResult({ key, session });
        },
        (cause) => {
          if (live && !controller.signal.aborted)
            setResult({
              key,
              session,
              error:
                cause instanceof Error ? cause.message : "Preview unavailable",
            });
        },
      );
    }
    const observer =
      typeof IntersectionObserver === "undefined" || large
        ? undefined
        : new IntersectionObserver(
            (entries) => {
              if (entries.some((entry) => entry.isIntersecting)) {
                observer?.disconnect();
                render();
              }
            },
            { rootMargin: "350px" },
          );
    if (observer && holder.current) observer.observe(holder.current);
    else render();
    return () => {
      live = false;
      controller.abort();
      observer?.disconnect();
    };
  }, [session, source, page, rotation, key, large]);
  return (
    <div
      ref={holder}
      className={`tk-real-preview ${large ? "is-large" : ""}`}
      aria-busy={!ready && !error}
    >
      {!ready && (
        <span className={error ? "tk-preview-error" : "tk-preview-loading"}>
          {error
            ? "Preview unavailable. You can still use the page controls."
            : "Loading page preview…"}
        </span>
      )}
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        style={{ opacity: ready ? 1 : 0 }}
      />
    </div>
  );
}

export function PdfPageDialog({
  session,
  choice,
  label,
  close,
}: {
  session: PdfPreviewSession;
  choice: PdfPageChoice;
  label: string;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="tk-page-dialog"
      aria-labelledby="tk-page-preview-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <header>
        <div>
          <h2 id="tk-page-preview-title">{label}</h2>
          <p>
            Source content and rotation. Watermarks, numbering and crop changes
            are applied when you create the PDF.
          </p>
        </div>
        <button onClick={close} aria-label="Close page preview">
          ×
        </button>
      </header>
      <div className="tk-page-dialog-body">
        <PdfPageThumbnail
          session={session}
          choice={choice}
          label={label}
          large
        />
      </div>
    </dialog>
  );
}
