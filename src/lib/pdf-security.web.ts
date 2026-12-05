export type PdfPermissions = {
  print: "none" | "low" | "full";
  modify: "none" | "all";
  extract: boolean;
  annotate: boolean;
  form: boolean;
  assemble: boolean;
};
export type SecurityOptions = {
  password?: string;
  userPassword?: string;
  ownerPassword?: string;
  permissions?: PdfPermissions;
};
export type SecurityResult = {
  bytes?: Uint8Array;
  hasWarnings?: boolean;
  result?: {
    encrypted?: boolean;
    needsPassword?: boolean;
    pdfVersion?: string;
    pageCount?: number | null;
    valid?: boolean;
    hasWarnings?: boolean;
  };
};
export async function runPdfSecurity(
  file: File | Uint8Array,
  operation: "lossless" | "protect" | "unlock" | "inspect" | "check",
  options: SecurityOptions = {},
): Promise<SecurityResult> {
  const bytes =
    file instanceof Uint8Array
      ? new Uint8Array(file)
      : new Uint8Array(await file.arrayBuffer());
  if (!bytes.length || bytes.length > 25_000_000)
    throw new Error("Choose a PDF up to 25 MB.");
  if (
    operation === "protect" &&
    [options.userPassword || "", options.ownerPassword || ""].some(
      (value) => new TextEncoder().encode(value).length > 127,
    )
  )
    throw new Error(
      "New passwords must fit within 127 UTF-8 bytes. Use a shorter password.",
    );
  if (
    operation === "protect" &&
    (!options.ownerPassword || options.ownerPassword === options.userPassword)
  )
    throw new Error(
      "Use a separate owner password, different from the opening password.",
    );
  return new Promise((resolve, reject) => {
    const worker = new Worker("/pdf-engine-worker.mjs", { type: "module" });
    const timeout = window.setTimeout(() => {
      worker.terminate();
      reject(new Error("Processing took too long. Try a smaller PDF."));
    }, 90_000);
    const finish = () => {
      clearTimeout(timeout);
      worker.terminate();
    };
    worker.onmessage = ({ data }) => {
      finish();
      if (data.error) reject(new Error(data.error));
      else resolve(data);
    };
    worker.onerror = () => {
      finish();
      reject(
        new Error("The local PDF engine could not run. Refresh and try again."),
      );
    };
    worker.postMessage({ operation, bytes: bytes.buffer, options }, [
      bytes.buffer,
    ]);
  });
}
