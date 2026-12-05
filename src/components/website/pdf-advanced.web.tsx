import { Link, router, type Href } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { zipSync } from "fflate";
import {
  ADVANCED_PDF_TOOLS,
  type AdvancedPdfAction,
} from "@/lib/pdf-tool-content";
import { takeToolFiles, queueToolFiles } from "@/lib/tool-upload.web";
import { loadPdfFiles } from "@/lib/pdf-workspace";
import {
  splitPdfDocument,
  splitPlan,
  bookletPlan,
  layoutPdfDocument,
  type SplitMode,
} from "@/lib/pdf-advanced-core";
import { runPdfSecurity, type PdfPermissions } from "@/lib/pdf-security.web";
import {
  inspectPdfDocument,
  updatePdfMetadata,
} from "@/lib/pdf-inspection.web";
import { ToolsShell } from "./tools-shell.web";
import { PdfToolSeo, PdfToolGuide } from "./pdf-tool-discovery.web";
import { pdfToolPath } from "@/lib/pdf-tool-routes";
import PdfEditor from "./pdf-editor.web";
import PdfCompare from "./pdf-compare.web";
import "./pdf-advanced.css";
type WorkbenchTool = AdvancedPdfAction | "split";
type Result = {
  url: string;
  name: string;
  note: string;
  mime: string;
  size: number;
};
const size = (bytes: number) =>
  bytes < 1_000_000
    ? `${Math.max(1, Math.round(bytes / 1000))} KB`
    : `${(bytes / 1_000_000).toFixed(2)} MB`;
const securityTools = ["protect", "unlock", "change-password", "permissions"];
const editorTools = ["editor", "annotate", "sign", "fill", "redact"];
export default function PdfAdvanced({
  initialTool,
}: {
  initialTool: WorkbenchTool;
}) {
  const [files, setFiles] = useState<File[]>([]),
    [count, setCount] = useState(0),
    [generation, setGeneration] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [status, setStatus] = useState(""),
    [drag, setDrag] = useState(false),
    [result, setResult] = useState<Result | null>(null);
  const input = useRef<HTMLInputElement>(null),
    locked = useRef(false),
    mounted = useRef(true),
    resultUrl = useRef("");
  const [splitMode, setSplitMode] = useState<SplitMode>("each"),
    [expression, setExpression] = useState("1-3;4-6"),
    [group, setGroup] = useState(2);
  const [paper, setPaper] = useState<"A4" | "Letter">("A4"),
    [binding, setBinding] = useState<"left" | "right">("left"),
    [signature, setSignature] = useState(0),
    [perSheet, setPerSheet] = useState(2),
    [margin, setMargin] = useState(18);
  const [password, setPassword] = useState(""),
    [newPassword, setNewPassword] = useState(""),
    [confirmPassword, setConfirmPassword] = useState(""),
    [ownerPassword, setOwnerPassword] = useState(""),
    [permissions, setPermissions] = useState<PdfPermissions>({
      print: "full",
      modify: "all",
      extract: true,
      annotate: true,
      form: true,
      assemble: true,
    });
  const [inspection, setInspection] = useState<Awaited<
      ReturnType<typeof inspectPdfDocument>
    > | null>(null),
    [metadata, setMetadata] = useState({
      title: "",
      author: "",
      subject: "",
      keywords: "",
    });
  const tool =
    initialTool === "split"
      ? {
          name: "Split PDF",
          detail: "Pick pages, split ranges, or create groups of pages.",
        }
      : ADVANCED_PDF_TOOLS.find((t) => t.id === initialTool)!;
  const chooseFiles = useCallback(
    async (next: File[]) => {
      if (locked.current || !next.length) return;
      locked.current = true;
      setBusy(true);
      setError("");
      setStatus("Checking your PDF files…");
      try {
        const allowed = initialTool === "compare" ? 2 : 1;
        if (next.length !== allowed)
          throw new Error(
            `Choose ${allowed === 1 ? "one PDF" : "exactly two PDFs"} for this tool.`,
          );
        if (
          next.some((f) => !f.name.toLowerCase().endsWith(".pdf")) ||
          next.reduce((n, f) => n + f.size, 0) > 25_000_000
        )
          throw new Error("Choose valid PDF files up to 25 MB combined.");
        let pages = 0;
        if (
          !securityTools.includes(initialTool) &&
          initialTool !== "lossless"
        ) {
          const docs = await loadPdfFiles(next);
          pages = docs[0].getPageCount();
        } else {
          const header = new TextDecoder().decode(
            await next[0].slice(0, 1024).arrayBuffer(),
          );
          if (!header.includes("%PDF-"))
            throw new Error("This is not a PDF file.");
        }
        if (!mounted.current) return;
        setFiles(next);
        setCount(pages);
        setGeneration((n) => n + 1);
        setResult(null);
        setInspection(null);
        setStatus("");
        setPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setOwnerPassword("");
        setExpression(
          pages >= 6 ? "1-3;4-6" : pages > 1 ? `1;2-${pages}` : "1",
        );
        setGroup(Math.min(2, pages || 2));
      } catch (cause) {
        if (mounted.current)
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not open these files.",
          );
      } finally {
        locked.current = false;
        if (mounted.current) setBusy(false);
      }
    },
    [initialTool],
  );
  useEffect(() => {
    mounted.current = true;
    const frame = requestAnimationFrame(() => {
      const pending = takeToolFiles();
      if (pending.length) void chooseFiles(pending);
    });
    return () => {
      cancelAnimationFrame(frame);
      mounted.current = false;
      if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    };
  }, [chooseFiles]);
  function output(
    bytes: Uint8Array,
    name: string,
    note: string,
    mime = "application/pdf",
  ) {
    if (!mounted.current) return;
    if (bytes.length > 100_000_000) {
      setError("Output exceeds 100 MB. Try fewer pages.");
      return;
    }
    if (resultUrl.current) URL.revokeObjectURL(resultUrl.current);
    const url = URL.createObjectURL(
      new Blob([new Uint8Array(bytes)], { type: mime }),
    );
    resultUrl.current = url;
    setResult({ url, name, note, mime, size: bytes.length });
  }
  function navigate(id: string) {
    if (files.length) queueToolFiles(files);
    router.push(pdfToolPath(id) as Href);
  }
  async function run() {
    if (!files.length || locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    setResult(null);
    setStatus("Processing on this device…");
    try {
      if (initialTool === "split") {
        const parts = await splitPdfDocument(
          files[0],
          splitMode,
          expression,
          group,
        );
        if (parts.length === 1)
          output(
            parts[0].bytes,
            "registerbox-extracted-pages.pdf",
            `Pages ${parts[0].pages.join(", ")} saved in one PDF.`,
          );
        else
          output(
            zipSync(Object.fromEntries(parts.map((p) => [p.name, p.bytes]))),
            "registerbox-split-pages.zip",
            `${parts.length} PDF files. Output groups: ${parts.map((p) => p.pages.join(", ")).join(" | ")}`,
            "application/zip",
          );
      } else if (initialTool === "booklet" || initialTool === "nup") {
        const prepared = await layoutPdfDocument(files[0], initialTool, {
          paper,
          binding,
          signature,
          perSheet,
          margin,
        });
        output(
          prepared.bytes,
          `registerbox-${initialTool}.pdf`,
          initialTool === "booklet"
            ? `${prepared.plan.length} sheet faces, with blank padding where needed. Print double-sided, flip on the short edge, at actual size; then fold and bind.`
            : `${perSheet} source pages per ${paper} landscape sheet. Text stays selectable.`,
        );
      } else if (initialTool === "lossless") {
        const prepared = await runPdfSecurity(files[0], "lossless", {
          password,
        });
        if (!prepared.bytes) throw new Error("No PDF was produced.");
        output(
          prepared.bytes,
          "registerbox-optimised.pdf",
          prepared.bytes.length < files[0].size
            ? "Lossless structure optimisation completed. Text and image content are preserved."
            : "This PDF is already compact. The original file was retained to avoid increasing its size.",
        );
      } else if (securityTools.includes(initialTool)) {
        if (initialTool === "unlock") {
          const prepared = await runPdfSecurity(files[0], "unlock", {
            password,
          });
          if (!prepared.bytes) throw new Error("No PDF was produced.");
          output(
            prepared.bytes,
            "registerbox-unlocked.pdf",
            "An unencrypted copy was created. Review its pages before sharing.",
          );
        } else {
          if (initialTool !== "permissions" && !newPassword)
            throw new Error("Enter an opening password.");
          if (newPassword !== confirmPassword)
            throw new Error("The opening passwords do not match.");
          if (!ownerPassword || ownerPassword === newPassword)
            throw new Error(
              "Enter a separate owner password, different from the opening password.",
            );
          const prepared = await runPdfSecurity(files[0], "protect", {
            password,
            userPassword: newPassword,
            ownerPassword,
            permissions,
          });
          if (!prepared.bytes) throw new Error("No PDF was produced.");
          output(
            prepared.bytes,
            "registerbox-protected.pdf",
            newPassword
              ? "AES-256 encryption applied. Opening requires the opening password; the separate owner password controls permissions."
              : "Owner-password permissions applied without an opening password. Supported readers enforce these restrictions; they do not prevent the file from being opened.",
          );
        }
        if (mounted.current) {
          setPassword("");
          setNewPassword("");
          setConfirmPassword("");
          setOwnerPassword("");
        }
      } else if (initialTool === "inspect") {
        const report = await inspectPdfDocument(files[0]);
        if (!mounted.current) return;
        setInspection(report);
        setMetadata({
          title: report.title,
          author: report.author,
          subject: report.subject,
          keywords: report.keywords,
        });
        setStatus("Document inspection complete.");
      }
      if (mounted.current && initialTool !== "inspect")
        setStatus("Your result is ready.");
    } catch (cause) {
      if (mounted.current)
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not process this document.",
        );
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  let splitGroups: number[][] = [];
  let planError = "";
  if (count && initialTool === "split")
    try {
      splitGroups = splitPlan(count, splitMode, expression, group);
    } catch (cause) {
      planError = cause instanceof Error ? cause.message : "Invalid range.";
    }
  let booklet: (number | null)[][] = [];
  if (count && initialTool === "booklet")
    try {
      booklet = bookletPlan(count, binding, signature);
    } catch (cause) {
      planError =
        cause instanceof Error ? cause.message : "Invalid booklet options.";
    }
  async function saveMetadata() {
    if (!files[0] || locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const bytes = await updatePdfMetadata(files[0], metadata);
      output(
        bytes,
        "registerbox-metadata.pdf",
        "Document title, author, subject and keywords updated. Stale XMP metadata was removed to keep these fields consistent.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not update metadata.",
      );
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <ToolsShell title="PDF workspace">
      <PdfToolSeo id={initialTool} />
      <div className="tk-studio-heading">
        <Link href="/tools">← All tools</Link>
        <span className="tk-kicker">PDF · PROCESSED ON YOUR DEVICE</span>
        <h1>{tool.name}</h1>
        <p>{tool.detail}</p>
      </div>
      <div className="px-workbench-nav">
        <button onClick={() => navigate("organise")}>
          PDF Studio / page organiser ↗
        </button>
        <details>
          <summary>Switch PDF tool</summary>
          <div className="tk-mode-list">
            {ADVANCED_PDF_TOOLS.map((t) => (
              <button
                key={t.id}
                disabled={initialTool === t.id}
                onClick={() => navigate(t.id)}
              >
                {t.name}
              </button>
            ))}
            <button onClick={() => navigate("split")}>
              Split by ranges / groups
            </button>
          </div>
        </details>
      </div>
      {files.length > 0 && editorTools.includes(initialTool) && (
        <p className="tk-fine">
          Switching tools opens the source file. Create your edited PDF first to
          keep your changes.
        </p>
      )}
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
          void chooseFiles(Array.from(e.dataTransfer.files));
        }}
      >
        <span className="tk-icon coral">↑</span>
        <div>
          <h2>
            {files.length
              ? files.map((f) => f.name).join(" + ")
              : initialTool === "compare"
                ? "Drop two PDFs to compare."
                : "Drop a PDF to begin."}
          </h2>
          <p>
            {initialTool === "compare" ? "Exactly two PDFs" : "One PDF"} · 25 MB
            combined{!securityTools.includes(initialTool) && initialTool !== "lossless" ? " · up to 100 pages" : ""}
            {securityTools.includes(initialTool)
              ? " · encrypted PDFs accepted"
              : " · unlock encrypted files before editing"}
          </p>
        </div>
        <button
          className="tk-primary"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {files.length
            ? "Choose new files"
            : "Choose PDF" + (initialTool === "compare" ? "s" : "")}
        </button>
        <input
          hidden
          ref={input}
          type="file"
          multiple={initialTool === "compare"}
          accept=".pdf,application/pdf"
          onChange={(e) => {
            void chooseFiles(Array.from(e.target.files || []));
            e.target.value = "";
          }}
        />
      </section>
      {files.length > 0 && (
        <>
          {editorTools.includes(initialTool) ? (
            <PdfEditor
              key={generation}
              file={files[0]}
              initialTool={initialTool as AdvancedPdfAction}
              output={output}
              invalidate={() => setResult(null)}
            />
          ) : initialTool === "compare" ? (
            <PdfCompare key={generation} files={files} output={output} />
          ) : (
            <section className="px-workbench-panel"><fieldset className="px-editor-fieldset" disabled={busy}>
              {initialTool === "split" && (
                <>
                  <div className="px-controls">
                    <label>
                      Split mode
                      <select
                        value={splitMode}
                        onChange={(e) => {
                          setSplitMode(e.target.value as SplitMode);
                          if (e.target.value === "pick")
                            setExpression(expression.replace(/;/g, ","));
                          setResult(null);
                        }}
                      >
                        <option value="each">Every page separately</option>
                        <option value="pick">Pick pages into one PDF</option>
                        <option value="ranges">Range groups</option>
                        <option value="every">Every N pages</option>
                      </select>
                    </label>
                    {(splitMode === "pick" || splitMode === "ranges") && (
                      <label>
                        {splitMode === "ranges"
                          ? "Groups, separated by semicolons"
                          : "Pages to keep"}
                        <input
                          value={expression}
                          onChange={(e) => {
                            setExpression(e.target.value);
                            setResult(null);
                          }}
                          placeholder={
                            splitMode === "ranges" ? "1-3;4-6" : "1-3,5"
                          }
                        />
                      </label>
                    )}
                    {splitMode === "every" && (
                      <label>
                        Pages per group
                        <input
                          type="number"
                          min="1"
                          max={count}
                          value={group}
                          onChange={(e) => {
                            setGroup(Number(e.target.value));
                            setResult(null);
                          }}
                        />
                      </label>
                    )}
                  </div>
                  <p>
                    {count} source pages.{" "}
                    {splitMode === "ranges"
                      ? "Each semicolon-separated group becomes a PDF; commas combine selections within a group."
                      : "Select the grouping you want before creating your files."}
                  </p>
                  {planError ? (
                    <p className="tk-error">{planError}</p>
                  ) : (
                    <ol className="px-output-plan">
                      {splitGroups.map((g, i) => (
                        <li key={i}>
                          <strong>File {i + 1}</strong>
                          <span>Pages {g.map((p) => p + 1).join(", ")}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </>
              )}
              {(initialTool === "booklet" || initialTool === "nup") && (
                <>
                  <div className="px-controls">
                    <label>
                      Sheet size
                      <select
                        value={paper}
                        onChange={(e) => {
                          setPaper(e.target.value as "A4" | "Letter");
                          setResult(null);
                        }}
                      >
                        <option>A4</option>
                        <option>Letter</option>
                      </select>
                    </label>
                    <label>
                      Outer margin (points)
                      <input
                        type="number"
                        min="0"
                        max="72"
                        value={margin}
                        onChange={(e) => {
                          setMargin(Number(e.target.value));
                          setResult(null);
                        }}
                      />
                    </label>
                    {initialTool === "nup" ? (
                      <label>
                        Pages per sheet
                        <select
                          value={perSheet}
                          onChange={(e) => {
                            setPerSheet(Number(e.target.value));
                            setResult(null);
                          }}
                        >
                          {[2, 4, 6, 9, 16].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <>
                        <label>
                          Binding
                          <select
                            value={binding}
                            onChange={(e) => {
                              setBinding(e.target.value as "left" | "right");
                              setResult(null);
                            }}
                          >
                            <option value="left">Left</option>
                            <option value="right">Right</option>
                          </select>
                        </label>
                        <label>
                          Signature size
                          <select
                            value={signature}
                            onChange={(e) => {
                              setSignature(Number(e.target.value));
                              setResult(null);
                            }}
                          >
                            <option value="0">One booklet</option>
                            {[4, 8, 16, 32].map((n) => (
                              <option key={n} value={n}>
                                {n} pages per signature
                              </option>
                            ))}
                          </select>
                        </label>
                      </>
                    )}
                  </div>
                  {initialTool === "booklet" && (
                    <>
                      <p>
                        Source pages are padded to multiples of four. Print
                        landscape, double-sided, flip on the short edge, at
                        actual size, then fold.
                      </p>
                      <ol className="px-output-plan">
                        {booklet.map((pair, i) => (
                          <li key={i}>
                            <strong>
                              Sheet {Math.floor(i / 2) + 1}{" "}
                              {i % 2 ? "back" : "front"}
                            </strong>
                            <span>
                              {pair
                                .map((p) =>
                                  p === null ? "Blank" : `Page ${p + 1}`,
                                )
                                .join(" | ")}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </>
                  )}
                </>
              )}
              {initialTool === "lossless" && (
                <>
                  <h2>Optimise structure, keep your content.</h2>
                  <p>
                    QPDF compresses internal streams and removes unused objects.
                    It does not downsample images or turn text into pictures.
                    Savings depend on the input; a larger candidate is
                    discarded.
                  </p>
                  <label>
                    Existing opening password, if needed
                    <input
                      type="password"
                      autoComplete="off"
                      value={password}
                      onChange={(e) => {
                        setResult(null);
                        setPassword(e.target.value);
                      }}
                    />
                  </label>
                </>
              )}
              {securityTools.includes(initialTool) && (
                <form
                  className="px-password-panel"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!busy) void run();
                  }}
                >
                  <fieldset className="px-password-fields" disabled={busy}>
                    <p>
                      Passwords are used only by the local processing worker and
                      are not saved. PDF edits and password changes invalidate
                      existing certificate-based signatures.
                    </p>
                    <label>
                      {initialTool === "protect"
                        ? "Existing password (only if this file is already encrypted)"
                        : "Current document password"}
                      <input
                        type="password"
                        autoComplete="off"
                        value={password}
                        onChange={(e) => {
                          setResult(null);
                          setPassword(e.target.value);
                        }}
                      />
                    </label>
                    {initialTool !== "unlock" && (
                      <>
                        <label>
                          {initialTool === "permissions"
                            ? "Optional opening password"
                            : "New opening password"}
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={newPassword}
                            onChange={(e) => {
                              setResult(null);
                              setNewPassword(e.target.value);
                            }}
                          />
                        </label>
                        <label>
                          Confirm opening password
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => {
                              setResult(null);
                              setConfirmPassword(e.target.value);
                            }}
                          />
                        </label>
                        <label>
                          Separate owner password
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={ownerPassword}
                            onChange={(e) => {
                              setResult(null);
                              setOwnerPassword(e.target.value);
                            }}
                          />
                        </label>
                        <fieldset>
                          <legend>Reader permissions</legend>
                          <label>
                            Printing
                            <select
                              aria-label="Printing"
                              value={permissions.print}
                              onChange={(e) => {
                                setResult(null);
                                setPermissions({
                                  ...permissions,
                                  print: e.target
                                    .value as PdfPermissions["print"],
                                });
                              }}
                            >
                              <option value="full">Full quality</option>
                              <option value="low">Low quality only</option>
                              <option value="none">Not allowed</option>
                            </select>
                          </label>
                          {(
                            [
                              "modify",
                              "extract",
                              "annotate",
                              "form",
                              "assemble",
                            ] as const
                          ).map((key) => (
                            <label className="px-check" key={key}>
                              <input
                                type="checkbox"
                                checked={
                                  key === "modify"
                                    ? permissions.modify === "all"
                                    : permissions[key]
                                }
                                onChange={(e) => {
                                  setResult(null);
                                  setPermissions({
                                    ...permissions,
                                    [key]:
                                      key === "modify"
                                        ? e.target.checked
                                          ? "all"
                                          : "none"
                                        : e.target.checked,
                                  });
                                }}
                              />
                              {
                                {
                                  modify: "Allow editing",
                                  extract: "Allow copying/extraction",
                                  annotate: "Allow annotations",
                                  form: "Allow form filling",
                                  assemble: "Allow page assembly",
                                }[key]
                              }
                            </label>
                          ))}
                        </fieldset>
                        <p className="tk-fine">
                          AES-256 protects the file when an opening password is
                          set. Permission restrictions are enforced by supported
                          PDF readers; owner-only restrictions do not stop
                          opening.
                        </p>
                      </>
                    )}
                  </fieldset>
                  <button
                    type="submit"
                    hidden
                    tabIndex={-1}
                    aria-hidden="true"
                  />
                </form>
              )}
              <button
                className="tk-primary"
                disabled={busy || !!planError}
                onClick={() => void run()}
              >
                {busy
                  ? "Working…"
                  : initialTool === "inspect"
                    ? "Inspect document"
                    : initialTool === "split"
                      ? "Create split files"
                      : initialTool === "unlock"
                        ? "Create unlocked copy"
                        : securityTools.includes(initialTool)
                          ? "Create protected PDF"
                          : initialTool === "lossless"
                            ? "Optimise PDF"
                            : "Create PDF"}{" "}
                ↓
              </button>
            </fieldset></section>
          )}
          {inspection && (
            <section className="px-inspection">
              <h2>Document inspection</h2>
              <div className="px-facts">
                <span>
                  <b>{inspection.pageCount}</b> pages
                </span>
                <span>
                  <b>{inspection.version}</b> PDF version
                </span>
                <span>
                  <b>{inspection.fonts.length}</b> fonts
                </span>
                <span>
                  <b>{inspection.images.length}</b> image resources
                </span>
                <span>
                  <b>{inspection.attachmentCount}</b> attachments
                </span>
                <span>
                  <b>{inspection.objectCount}</b> PDF objects
                </span>
              </div>
              <fieldset className="px-metadata-fields" disabled={busy}>
                {(["title", "author", "subject", "keywords"] as const).map(
                  (key) => (
                    <label key={key}>
                      {key}
                      <input
                        value={metadata[key]}
                        onChange={(e) => {
                          setResult(null);
                          setMetadata({ ...metadata, [key]: e.target.value });
                        }}
                      />
                    </label>
                  ),
                )}
                <button disabled={busy} onClick={() => void saveMetadata()}>
                  Save metadata to new PDF
                </button>
              </fieldset>
              <details open>
                <summary>
                  Page sizes, rotation, annotations and text counts
                </summary>
                <div className="px-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Page</th>
                        <th>Visible size (points)</th>
                        <th>Rotation</th>
                        <th>Words</th>
                        <th>Annotations</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inspection.pages.map((p) => (
                        <tr key={p.page}>
                          <td>{p.page}</td>
                          <td>
                            {p.cropBox.width.toFixed(1)} ×{" "}
                            {p.cropBox.height.toFixed(1)}
                          </td>
                          <td>{p.rotation}°</td>
                          <td>{p.wordCount}</td>
                          <td>{p.annotations.length}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
              <details>
                <summary>Fonts and image colour spaces</summary>
                <pre>
                  {JSON.stringify(
                    { fonts: inspection.fonts, images: inspection.images },
                    null,
                    2,
                  )}
                </pre>
              </details>
              <details>
                <summary>Metadata and structure</summary>
                <pre>
                  {JSON.stringify(
                    {
                      creator: inspection.creator,
                      producer: inspection.producer,
                      created: inspection.created,
                      modified: inspection.modified,
                      metadata: inspection.metadata,
                      xmp: inspection.xmp,
                      formFields: inspection.formFields,
                      bookmarkCount: inspection.bookmarkCount,
                    },
                    null,
                    2,
                  )}
                </pre>
              </details>
              <details>
                <summary>
                  Embedded attachments ({inspection.attachmentCount})
                </summary>
                {inspection.attachments.length ? (
                  inspection.attachments.map((attachment, i) => (
                    <button
                      key={i}
                      onClick={() =>
                        output(
                          attachment.bytes,
                          attachment.name
                            .replace(/[\\/]/g, "_")
                            .slice(0, 120) || "attachment.bin",
                          "Embedded file extracted from the PDF.",
                          "application/octet-stream",
                        )
                      }
                    >
                      Extract {attachment.name} ({size(attachment.size)})
                    </button>
                  ))
                ) : (
                  <p>No attachments found.</p>
                )}
              </details>
              <button
                onClick={() => {
                  const report = {
                    ...inspection,
                    attachments: inspection.attachments.map(
                      ({ name, size }) => ({ name, size }),
                    ),
                  };
                  output(
                    new TextEncoder().encode(JSON.stringify(report, null, 2)),
                    "registerbox-pdf-inspection.json",
                    "Inspection report with document metadata and per-page facts. Attachment bytes are not included.",
                    "application/json",
                  );
                }}
              >
                Download inspection report
              </button>
            </section>
          )}
        </>
      )}
      <p role="status" className="px-status">
        {status}
      </p>
      {error && (
        <p role="alert" className="tk-error">
          {error}
        </p>
      )}
      {result && (
        <section className="px-download" role="status">
          <div>
            <h2>Your result is ready.</h2>
            <p>{result.note}</p>
            <small>
              {result.name} · {size(result.size)}
              {files.length
                ? ` · input ${size(files.reduce((n, f) => n + f.size, 0))}`
                : ""}
            </small>
          </div>
          <a className="tk-primary" href={result.url} download={result.name}>
            Download{" "}
            {result.mime === "application/pdf"
              ? "PDF"
              : result.name.endsWith(".zip")
                ? "ZIP"
                : result.name.endsWith(".png")
                  ? "PNG"
                  : "file"}{" "}
            ↓
          </a>
          {result.mime === "application/pdf" && (
            <a href={result.url} target="_blank" rel="noreferrer">
              Review exported PDF ↗
            </a>
          )}
          {result.mime === "application/pdf" && (
            <button
              onClick={() => {
                void fetch(result.url)
                  .then((response) => response.arrayBuffer())
                  .then((bytes) => {
                    queueToolFiles([
                      new File([bytes], result.name, {
                        type: "application/pdf",
                      }),
                    ]);
                    router.push(
                      pdfToolPath(securityTools.includes(initialTool) && initialTool !== "unlock" ? "unlock" : "editor") as Href,
                    );
                  });
              }}
            >
              Open exported PDF in{" "}
              {securityTools.includes(initialTool) && initialTool !== "unlock"
                ? "Unlock"
                : "Editor"}{" "}
              ↗
            </button>
          )}
        </section>
      )}
      <section className="tk-help">
        <h2>Your source stays unchanged.</h2>
        <p>
          PDF files are processed on this device. Use a password you know to
          unlock a document. Visual signing does not provide certificate-based
          identity verification. Review the exported copy before using it.
        </p>
        <p>
          Powered by{" "}
          <a
            href="https://qpdf.readthedocs.io/"
            target="_blank"
            rel="noreferrer"
          >
            QPDF
          </a>
          ,{" "}
          <a href="https://pdf-lib.js.org/" target="_blank" rel="noreferrer">
            PDF-Lib
          </a>{" "}
          and{" "}
          <a
            href="https://mozilla.github.io/pdf.js/"
            target="_blank"
            rel="noreferrer"
          >
            PDF.js
          </a>
          .
        </p>
      </section>
      <PdfToolGuide id={initialTool} />
    </ToolsShell>
  );
}
