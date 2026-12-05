import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { createPdfPreviewSession } from "@/lib/pdf-previews.web";
import {
  readPdfForm,
  type FormField,
  type FormValue,
} from "@/lib/pdf-advanced-core";
import {
  editorImage,
  exportEditedPdf,
  findPdfRedactions,
  type PdfEdit,
  type EditKind,
} from "@/lib/pdf-editor-engine.web";
import { PdfPageThumbnail } from "./pdf-page-preview.web";
import type { AdvancedPdfAction } from "@/lib/pdf-tool-content";
type Tool = "select" | "form" | "draw-signature" | EditKind;
type Info = Awaited<
  ReturnType<ReturnType<typeof createPdfPreviewSession>["pageInfo"]>
>;
type Gesture = {
  mode: "create" | "move" | "resize" | "stroke";
  start: [number, number];
  object: PdfEdit;
};
const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const toolList: { id: Tool; name: string }[] = [
  { id: "select", name: "Select / move" },
  { id: "text", name: "Add text" },
  { id: "replace", name: "Replace text visually" },
  { id: "image", name: "Add image" },
  { id: "highlight", name: "Highlight" },
  { id: "underline", name: "Underline" },
  { id: "rectangle", name: "Rectangle" },
  { id: "draw", name: "Draw" },
  { id: "comment", name: "Comment" },
  { id: "signature", name: "Type signature" },
  { id: "draw-signature", name: "Draw signature" },
  { id: "form", name: "Fill forms" },
  { id: "redact", name: "Redact permanently" },
];
export function PdfFormControl({
  field,
  value,
  change,
}: {
  field: FormField;
  value: FormValue;
  change: (value: FormValue) => void;
}) {
  const disabled = field.readOnly || field.type === "unsupported";
  if (field.type === "checkbox")
    return (
      <input
        aria-label={field.name}
        type="checkbox"
        checked={value === true}
        disabled={disabled}
        onChange={(e) => change(e.target.checked)}
      />
    );
  if (
    field.type === "dropdown" ||
    field.type === "radio" ||
    field.type === "list"
  )
    return (
      <select
        aria-label={field.name}
        disabled={disabled}
        multiple={field.type === "list"}
        value={
          field.type === "list"
            ? Array.isArray(value)
              ? value
              : [String(value)]
            : Array.isArray(value)
              ? value[0] || ""
              : String(value)
        }
        onChange={(e) =>
          change(
            field.type === "list"
              ? Array.from(e.target.selectedOptions).map((o) => o.value)
              : e.target.value,
          )
        }
      >
        <option value="">Choose…</option>
        {field.options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  return field.multiline ? (
    <textarea
      aria-label={field.name}
      disabled={disabled}
      value={String(value)}
      onChange={(e) => change(e.target.value)}
    />
  ) : (
    <input
      aria-label={field.name}
      disabled={disabled}
      value={String(value)}
      onChange={(e) => change(e.target.value)}
    />
  );
}
export default function PdfEditor({
  file,
  initialTool,
  output,
  invalidate,
}: {
  file: File;
  initialTool: AdvancedPdfAction;
  invalidate: () => void;
  output: (bytes: Uint8Array, name: string, note: string) => void;
}) {
  const [page, setPage] = useState(0),
    [info, setInfo] = useState<{ page: number; value: Info } | null>(null),
    [fields, setFields] = useState<FormField[]>([]),
    [values, setValues] = useState<Record<string, FormValue>>({});
  const [history, setHistory] = useState<PdfEdit[][]>([[]]),
    [position, setPosition] = useState(0),
    [selected, setSelected] = useState<number | null>(null),
    [draft, setDraft] = useState<PdfEdit | null>(null);
  const [tool, setTool] = useState<Tool>(
    initialTool === "fill"
      ? "form"
      : initialTool === "redact"
        ? "redact"
        : initialTool === "annotate"
          ? "highlight"
          : initialTool === "sign"
            ? "signature"
            : "select",
  );
  const [text, setText] = useState(
      initialTool === "sign" ? "Your name" : "Your text",
    ),
    [fontSize, setFontSize] = useState(16),
    [color, setColor] = useState("#222222"),
    [lineWidth, setLineWidth] = useState(2),
    [search, setSearch] = useState(""),
    [flatten, setFlatten] = useState(false),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState(""),
    [error, setError] = useState("");
  const imageInput = useRef<HTMLInputElement>(null),
    overlay = useRef<SVGSVGElement>(null),
    gesture = useRef<Gesture | null>(null),
    serial = useRef(0),
    mounted = useRef(true),
    locked = useRef(false);
  const files = useMemo(() => [file], [file]);
  const session = useMemo(() => createPdfPreviewSession(files), [files]);
  useEffect(() => session.retain(), [session]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    let live = true;
    void session.pageInfo(0, page).then(
      (value) => {
        if (live) setInfo({ page, value });
      },
      (cause) => {
        if (live)
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not read this page.",
          );
      },
    );
    return () => {
      live = false;
    };
  }, [session, page]);
  useEffect(() => {
    let live = true;
    void readPdfForm(file).then(
      (result) => {
        if (live) setFields(result);
      },
      (cause) => {
        if (live)
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not read form fields.",
          );
      },
    );
    return () => {
      live = false;
    };
  }, [file]);
  const data = info?.page === page ? info.value : null,
    edits = history[position];
  const visible = edits
    .filter((e) => e.page === page)
    .map((e) => (draft?.id === e.id ? draft : e));
  if (draft && !visible.some((e) => e.id === draft.id)) visible.push(draft);
  const active = visible.find((e) => e.id === selected);
  function commit(next: PdfEdit[]) {
    invalidate();
    setHistory([...history.slice(0, position + 1), next].slice(-50));
    setPosition(Math.min(position + 1, 49));
    setDraft(null);
    setError("");
  }
  function update(id: number, patch: Partial<PdfEdit>) {
    commit(
      edits.map((e) => {
        if (e.id !== id) return e;
        const next = { ...e, ...patch };
        if (
          e.points &&
          ["x", "y", "w", "h"].some((key) => Object.hasOwn(patch, key))
        )
          next.points = e.points.map(([x, y]) => [
            next.x + (x - e.x) * (e.w ? next.w / e.w : 1),
            next.y + (y - e.y) * (e.h ? next.h / e.h : 1),
          ]);
        return next;
      }),
    );
  }
  function point(event: PointerEvent<SVGSVGElement>): [number, number] {
    const r = event.currentTarget.getBoundingClientRect();
    return [
      clamp((event.clientX - r.left) / r.width),
      clamp((event.clientY - r.top) / r.height),
    ];
  }
  function down(event: PointerEvent<SVGSVGElement>) {
    if (busy || !data || tool === "form" || event.button !== 0) return;
    const start = point(event),
      target = event.target as Element,
      hit = target.closest("[data-edit-id]"),
      id = hit ? Number(hit.getAttribute("data-edit-id")) : null;
    if (tool === "select") {
      const object = edits.find((e) => e.id === id);
      setSelected(object?.id ?? null);
      if (!object) return;
      gesture.current = {
        mode: target.hasAttribute("data-resize") ? "resize" : "move",
        start,
        object,
      };
      setDraft(object);
    } else {
      if (tool === "image") {
        imageInput.current?.click();
        return;
      }
      const kind: EditKind = tool === "draw-signature" ? "signature" : tool;
      const stroke = tool === "draw" || tool === "draw-signature";
      const object: PdfEdit = {
        id: serial.current++,
        page,
        kind,
        x: start[0],
        y: start[1],
        w: 0,
        h: 0,
        fontSize,
        color: kind === "highlight" ? "#ffda54" : color,
        lineWidth,
        text:
          ["text", "replace", "signature", "comment"].includes(kind) && !stroke
            ? text
            : undefined,
        points: stroke ? [start] : undefined,
      };
      gesture.current = { mode: stroke ? "stroke" : "create", start, object };
      setDraft(object);
      setSelected(object.id);
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    const state = gesture.current;
    if (!state) return;
    const now = point(event),
      original = state.object,
      dx = now[0] - state.start[0],
      dy = now[1] - state.start[1];
    let next: PdfEdit;
    if (state.mode === "move") {
      const x = clamp(original.x + dx, 0, 1 - original.w),
        y = clamp(original.y + dy, 0, 1 - original.h);
      const tx = x - original.x,
        ty = y - original.y;
      next = {
        ...original,
        x,
        y,
        points: original.points?.map(([a, b]) => [a + tx, b + ty]),
      };
    } else if (state.mode === "resize") {
      const w = clamp(original.w + dx, 0.005, 1 - original.x),
        h = clamp(original.h + dy, 0.005, 1 - original.y);
      next = {
        ...original,
        w,
        h,
        fontSize: ['text', 'replace', 'signature'].includes(original.kind) && !original.points
          ? clamp(original.fontSize * Math.min(w / Math.max(original.w, .001), h / Math.max(original.h, .001)), 6, 96)
          : original.fontSize,
        points: original.points?.map(([x, y]) => [
          original.x + ((x - original.x) * w) / Math.max(original.w, 0.001),
          original.y + ((y - original.y) * h) / Math.max(original.h, 0.001),
        ]),
      };
    } else if (state.mode === "stroke") {
      const points = [...(draft?.points || original.points || []), now].slice(
        0,
        3000,
      ) as [number, number][];
      const xs = points.map((p) => p[0]),
        ys = points.map((p) => p[1]);
      next = {
        ...original,
        points,
        x: Math.min(...xs),
        y: Math.min(...ys),
        w: Math.max(...xs) - Math.min(...xs),
        h: Math.max(...ys) - Math.min(...ys),
      };
    } else
      next = {
        ...original,
        x: Math.min(state.start[0], now[0]),
        y: Math.min(state.start[1], now[1]),
        w: Math.abs(dx),
        h: Math.abs(dy),
      };
    setDraft(next);
  }
  function finish() {
    const state = gesture.current;
    if (!state) return;
    gesture.current = null;
    let next = draft || state.object;
    if (state.mode === "stroke" && (next.points?.length || 0) < 2) {
      setDraft(null);
      return;
    }
    if (state.mode === "create" && (next.w < 0.005 || next.h < 0.005))
      next = {
        ...next,
        w: Math.min(next.kind === "comment" ? 0.035 : 0.32, 1 - next.x),
        h: Math.min(next.kind === "comment" ? 0.035 : 0.065, 1 - next.y),
      };
    commit(
      edits.some((e) => e.id === next.id)
        ? edits.map((e) => (e.id === next.id ? next : e))
        : [...edits, next],
    );
    if (
      state.mode === "create" &&
      ["text", "replace", "signature", "image", "comment"].includes(next.kind)
    )
      setTool("select");
  }
  async function image(fileToAdd: File) {
    try {
      setBusy(true);
      const image = await editorImage(fileToAdd);
      if (!mounted.current) return;
      let w = 0.35,
        h = (w * (data?.width || 595)) / (data?.height || 842) / image.ratio;
      if (h > 0.45) {
        w *= 0.45 / h;
        h = 0.45;
      }
      const object: PdfEdit = {
        id: serial.current++,
        page,
        kind: "image",
        x: 0.2,
        y: 0.2,
        w,
        h,
        fontSize,
        color,
        lineWidth,
        image: image.url,
      };
      commit([...edits, object]);
      setSelected(object.id);
      setTool("select");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not add this image.",
      );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function searchRedactions() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const found = await findPdfRedactions(file, search);
      if (!mounted.current) return;
      if (!found.length) {
        setStatus(
          "No selectable-text matches. For scanned pages, draw boxes over the content.",
        );
        return;
      }
      commit([...edits, ...found.map((e) => ({ ...e, id: serial.current++ }))]);
      setPage(found[0].page);
      setTool("redact");
      setStatus(
        `${found.length} text runs marked. Review every box before exporting.`,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Search failed.");
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function save() {
    if (initialTool === "redact" && !edits.some((e) => e.kind === "redact")) {
      setError("Draw redaction boxes or mark search matches before exporting.");
      return;
    }
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    setStatus("Preparing your edited PDF…");
    try {
      const result = await exportEditedPdf(
        file,
        edits,
        { fields: values, flatten },
        (message) => {
          if (!mounted.current) throw new Error("Export cancelled.");
          setStatus(message);
        },
      );
      if (!mounted.current) return;
      if (result.bytes.length > 100_000_000)
        throw new Error(
          "Edited output exceeds 100 MB. Use fewer edits or pages.",
        );
      output(
        result.bytes,
        "registerbox-edited.pdf",
        result.rasterized
          ? "Redactions are burned into a rebuilt image-only document. Original text, attachments, comments and metadata are not retained. Text is no longer selectable on any page."
          : "Your edits and form values are saved. Visual signatures are not certificate-based digital signatures.",
      );
      setStatus("Your edited PDF is ready.");
    } catch (cause) {
      if (mounted.current)
        setError(
          cause instanceof Error ? cause.message : "Could not export this PDF.",
        );
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  const fieldValue = (field: FormField) =>
    Object.hasOwn(values, field.name) ? values[field.name] : field.value;
  const changeField = (field: FormField, value: FormValue) => {
    invalidate();
    setValues((current) => ({ ...current, [field.name]: value }));
  };
  return (
    <section className="px-editor">
      <fieldset disabled={busy} className="px-editor-fieldset">
        <div className="px-editor-tools" aria-label="PDF editing tools">
          {toolList.map((t) => (
            <button
              key={t.id}
              disabled={busy}
              aria-pressed={tool === t.id}
              onClick={() => {
                setTool(t.id);
                if (t.id === "image") imageInput.current?.click();
              }}
            >
              {t.name}
            </button>
          ))}
          <input
            hidden
            ref={imageInput}
            type="file"
            accept=".png,.jpg,.jpeg,image/png,image/jpeg"
            onChange={(e) => {
              const chosen = e.target.files?.[0];
              if (chosen) void image(chosen);
              e.target.value = "";
            }}
          />
        </div>
        <div className="px-editor-options">
          <label>
            {tool === "signature" ? "Signature name" : "Text / comment"}
            <input
              value={text}
              maxLength={10000}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <label>
            Size
            <input
              type="number"
              min="6"
              max="96"
              value={active && tool === 'select' ? active.fontSize : fontSize}
              onChange={(e) => {
                const value = clamp(Number(e.target.value), 6, 96); setFontSize(value);
                if (active && tool === 'select') update(active.id, { fontSize: value });
              }}
            />
          </label>
          <label>
            Colour
            <input
              type="color"
              value={active && tool === 'select' ? active.color : color}
              onChange={(e) => { setColor(e.target.value); if (active && tool === 'select') update(active.id, { color: e.target.value }); }}
            />
          </label>
          <label>
            Pen width
            <input
              type="number"
              min="1"
              max="20"
              value={active && tool === 'select' ? active.lineWidth : lineWidth}
              onChange={(e) => { const value = clamp(Number(e.target.value), 1, 20); setLineWidth(value); if (active && tool === 'select') update(active.id, { lineWidth: value }); }}
            />
          </label>
          <button
            disabled={position === 0 || busy}
            onClick={() => {
              invalidate();
              setPosition(position - 1);
              setSelected(null);
            }}
          >
            Undo
          </button>
          <button
            disabled={position === history.length - 1 || busy}
            onClick={() => {
              invalidate();
              setPosition(position + 1);
              setSelected(null);
            }}
          >
            Redo
          </button>
        </div>
        {tool === "replace" && (
          <p className="tk-notice">
            Visual replacement covers the old words and adds your text. Use
            permanent redaction to remove the original content.
          </p>
        )}
        {(tool === "signature" ||
          tool === "draw-signature" ||
          initialTool === "sign") && (
          <p className="tk-notice">
            Draw directly on the page, type your name, or use Add image to
            upload a signature. These are visual electronic signatures, not
            certificate-based digital signatures.
          </p>
        )}
        <div className="px-redaction-search">
          <label>
            Find text to redact
            <input
              placeholder="Name, number or phrase"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <button
            disabled={busy || !search.trim()}
            onClick={() => void searchRedactions()}
          >
            Mark matches for redaction
          </button>
          <span>
            Search marks whole text runs. Review the boxes; scanned text needs
            drawn boxes.
          </span>
        </div>
        {edits.some((e) => e.kind === "redact") && (
          <p className="tk-notice">
            Permanent redaction rebuilds every page as an image, burning in
            black boxes and removing original document objects, metadata and
            attachments. Selectable text and interactive forms are lost
            throughout the result.
          </p>
        )}
        <div className="px-editor-navigation">
          <button
            disabled={page === 0 || busy}
            onClick={() => {
              setPage(page - 1);
              setSelected(null);
            }}
          >
            ← Previous page
          </button>
          <label>
            Page{" "}
            <input
              aria-label="Editor page"
              type="number"
              min="1"
              max={data?.pageCount || info?.value.pageCount || 1}
              value={page + 1}
              onChange={(e) => {
                setPage(
                  clamp(
                    Number(e.target.value) - 1,
                    0,
                    (info?.value.pageCount || 1) - 1,
                  ),
                );
                setSelected(null);
              }}
            />{" "}
            of {info?.value.pageCount || "…"}
          </label>
          <button
            disabled={busy || !info || page >= info.value.pageCount - 1}
            onClick={() => {
              setPage(page + 1);
              setSelected(null);
            }}
          >
            Next page →
          </button>
        </div>
        <div className="px-editor-layout">
          <div className="px-editor-paper-wrap">
            <p className="tk-fine">
              {tool === "select"
                ? "Select an object to move or resize it. Use the properties panel for precise placement."
                : tool === "form"
                  ? "Complete fields on the page or in the form panel."
                  : "Click or drag on the page to place your edit."}
            </p>
            <div
              className="px-editor-paper"
              style={{
                aspectRatio: `${data?.width || 595}/${data?.height || 842}`,
              }}
            >
              <PdfPageThumbnail
                session={session}
                choice={{ source: 0, page, rotation: 0 }}
                label={`PDF editor source page ${page + 1}`}
                large
              />
              {data && (
                <div
                  className="px-form-widgets"
                  style={{ pointerEvents: tool === "form" ? "auto" : "none" }}
                >
                  {data.widgets.map((widget) => {
                    const field = fields.find((f) => f.name === widget.name);
                    if (!field || field.type === "unsupported") return null;
                    return (
                      <div
                        key={widget.id}
                        className="px-widget"
                        style={{
                          left: `${widget.x * 100}%`,
                          top: `${widget.y * 100}%`,
                          width: `${widget.w * 100}%`,
                          height: `${widget.h * 100}%`,
                        }}
                      >
                        {field.type === "radio" ? (
                          <input
                            type="radio"
                            aria-label={`${field.name}: ${widget.value}`}
                            disabled={field.readOnly}
                            checked={fieldValue(field) === widget.value}
                            onChange={() => changeField(field, widget.value)}
                          />
                        ) : (
                          <PdfFormControl
                            field={field}
                            value={fieldValue(field)}
                            change={(value) => changeField(field, value)}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {data && (
                <svg
                  ref={overlay}
                  className="px-editor-overlay"
                  viewBox={`0 0 ${data.width} ${data.height}`}
                  style={{ pointerEvents: tool === "form" ? "none" : "auto" }}
                  tabIndex={0}
                  role="group"
                  aria-label="PDF page editing surface"
                  onPointerDown={down}
                  onPointerMove={move}
                  onPointerUp={finish}
                  onPointerCancel={() => {
                    gesture.current = null;
                    setDraft(null);
                  }}
                  onKeyDown={(e) => {
                    if (busy) return;
                    if (
                      (e.key === "Delete" || e.key === "Backspace") &&
                      active
                    ) {
                      e.preventDefault();
                      commit(edits.filter((o) => o.id !== active.id));
                      setSelected(null);
                    }
                    if (e.key === "Escape") {
                      setSelected(null);
                      setTool("select");
                    }
                  }}
                >
                  {visible.map((object) => {
                    const x = object.x * data.width,
                      y = object.y * data.height,
                      w = object.w * data.width,
                      h = object.h * data.height;
                    return (
                      <g key={object.id} data-edit-id={object.id}>
                        {tool === 'select' && <rect x={x} y={y} width={Math.max(w,10)} height={Math.max(h,10)} fill="transparent" pointerEvents="all"/>}
                        {object.kind === "image" && object.image ? (
                          <image
                            href={object.image}
                            x={x}
                            y={y}
                            width={w}
                            height={h}
                            preserveAspectRatio="none"
                          />
                        ) : object.points ? (
                          <polyline
                            points={object.points
                              .map(
                                ([a, b]) =>
                                  `${a * data.width},${b * data.height}`,
                              )
                              .join(" ")}
                            stroke={object.color}
                            strokeWidth={object.lineWidth}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            fill="none"
                          />
                        ) : object.kind === "comment" ? (
                          <g>
                            <rect
                              x={x}
                              y={y}
                              width={Math.max(w, 18)}
                              height={Math.max(h, 18)}
                              fill="#ffda54"
                              stroke="#927520"
                            />
                            <text
                              x={x + 4}
                              y={y + 14}
                              fontSize="14"
                              fill="#292721"
                            >
                              ✎
                            </text>
                          </g>
                        ) : ["text", "replace", "signature"].includes(
                            object.kind,
                          ) ? (
                          <g>
                            {object.kind === "replace" && (
                              <rect
                                x={x}
                                y={y}
                                width={w}
                                height={h}
                                fill="white"
                              />
                            )}
                            <text
                              x={x}
                              y={y + object.fontSize}
                              fill={object.color}
                              fontFamily={
                                object.kind === "signature"
                                  ? "Times New Roman,serif"
                                  : "Arial,sans-serif"
                              }
                              fontStyle={
                                object.kind === "signature"
                                  ? "italic"
                                  : undefined
                              }
                              fontSize={object.fontSize}
                            >
                              {(object.text || "")
                                .split("\n")
                                .map((line, i) => (
                                  <tspan
                                    x={x}
                                    dy={i === 0 ? 0 : object.fontSize * 1.2}
                                    key={i}
                                  >
                                    {line}
                                  </tspan>
                                ))}
                            </text>
                          </g>
                        ) : object.kind === "underline" ? (
                          <line
                            x1={x}
                            y1={y + h}
                            x2={x + w}
                            y2={y + h}
                            stroke={object.color}
                            strokeWidth={object.lineWidth}
                          />
                        ) : (
                          <rect
                            x={x}
                            y={y}
                            width={w}
                            height={h}
                            fill={
                              object.kind === "redact"
                                ? "#000"
                                : object.kind === "highlight"
                                  ? object.color
                                  : "none"
                            }
                            fillOpacity={object.kind === "highlight" ? 0.3 : 1}
                            stroke={
                              object.kind === "rectangle"
                                ? object.color
                                : undefined
                            }
                            strokeWidth={object.lineWidth}
                          />
                        )}
                        {tool === "select" && object.id === selected && (
                          <g pointerEvents="none">
                            <rect
                              x={x - 2}
                              y={y - 2}
                              width={w + 4}
                              height={h + 4}
                              stroke="#2462ed"
                              strokeWidth="1.5"
                              fill="none"
                              strokeDasharray="4 3"
                            />
                            <rect
                              pointerEvents="all"
                              data-edit-id={object.id}
                              data-resize
                              x={x + w - 5}
                              y={y + h - 5}
                              width="10"
                              height="10"
                              fill="#2462ed"
                            />
                          </g>
                        )}
                      </g>
                    );
                  })}
                </svg>
              )}
            </div>
          </div>
          <aside className="px-editor-properties">
            <h3>Selected object</h3>
            {active ? (
              <>
                <p>
                  {active.kind} · page {active.page + 1}
                </p>
                {["text", "replace", "signature", "comment"].includes(
                  active.kind,
                ) &&
                  !active.points && (
                    <label>
                      Content
                      <textarea
                        value={active.text || ""}
                        onChange={(e) =>
                          update(active.id, { text: e.target.value })
                        }
                      />
                    </label>
                  )}
                <div className="px-properties-grid">
                  {(["x", "y", "w", "h"] as const).map((key) => (
                    <label key={key}>
                      {
                        {
                          x: "Left %",
                          y: "Top %",
                          w: "Width %",
                          h: "Height %",
                        }[key]
                      }
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step=".5"
                        value={Math.round(active[key] * 1000) / 10}
                        onChange={(e) => {
                          const n = clamp(Number(e.target.value) / 100);
                          const patch =
                            key === "x"
                              ? { x: Math.min(n, 1 - active.w) }
                              : key === "y"
                                ? { y: Math.min(n, 1 - active.h) }
                                : key === "w"
                                  ? { w: Math.min(n, 1 - active.x) }
                                  : { h: Math.min(n, 1 - active.y) };
                          update(active.id, patch);
                        }}
                      />
                    </label>
                  ))}
                </div>
                <button
                  onClick={() => {
                    commit(edits.filter((e) => e.id !== active.id));
                    setSelected(null);
                  }}
                >
                  Delete object
                </button>
              </>
            ) : (
              <p>Use Select / move, then click an object.</p>
            )}
            <details open={tool === "form"}>
              <summary>Form fields ({fields.length})</summary>
              {fields.length === 0 ? (
                <p>
                  No standard form fields found. Use Add text and visual check
                  marks for a flat document.
                </p>
              ) : (
                fields.map((field) => (
                  <label className="px-field" key={field.name}>
                    <span>
                      {field.name}
                      {field.readOnly ? " (read only)" : ""}
                    </span>
                    <PdfFormControl
                      field={field}
                      value={fieldValue(field)}
                      change={(value) => changeField(field, value)}
                    />
                  </label>
                ))
              )}
              <label className="px-check">
                <input
                  type="checkbox"
                  checked={flatten}
                  onChange={(e) => {
                    invalidate();
                    setFlatten(e.target.checked);
                  }}
                />{" "}
                Make form values permanent (flatten)
              </label>
            </details>
            <details>
              <summary>Objects ({edits.length})</summary>
              {edits.map((edit, i) => (
                <button
                  className="px-object-choice"
                  key={edit.id}
                  aria-pressed={selected === edit.id}
                  onClick={() => {
                    setPage(edit.page);
                    setSelected(edit.id);
                    setTool("select");
                  }}
                >
                  {i + 1}. {edit.kind} · page {edit.page + 1}
                </button>
              ))}
            </details>
            <button
              className="tk-primary"
              disabled={busy}
              onClick={() => void save()}
            >
              {busy ? "Working…" : "Create edited PDF"} ↓
            </button>
          </aside>
        </div>
      </fieldset>
      <p role="status" className="px-status">
        {status}
      </p>
      {error && (
        <p role="alert" className="tk-error">
          {error}
        </p>
      )}
    </section>
  );
}
