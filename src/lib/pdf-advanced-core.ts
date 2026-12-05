import { loadPdfFiles } from "./pdf-workspace";
export type SplitMode = "pick" | "ranges" | "each" | "every";
export function parsePageRange(value: string, pageCount: number): number[] {
  if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > 100)
    throw new Error("Use a PDF with 1–100 pages.");
  if (!value.trim()) throw new Error("Enter pages, for example 1-3, 5.");
  const pages: number[] = [];
  for (const part of value.split(",")) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match)
      throw new Error(`Invalid page range: ${part.trim() || "(empty)"}.`);
    const start = Number(match[1]),
      end = Number(match[2] || match[1]);
    if (start < 1 || end > pageCount || start > end)
      throw new Error(`Use ascending page numbers between 1 and ${pageCount}.`);
    for (let n = start; n <= end; n++)
      if (!pages.includes(n - 1)) pages.push(n - 1);
  }
  return pages;
}
export function splitPlan(
  count: number,
  mode: SplitMode,
  expression: string,
  every = 1,
): number[][] {
  if (mode === "pick") return [parsePageRange(expression, count)];
  if (mode === "ranges") {
    const groups = expression.split(";");
    if (groups.length > 100) throw new Error("Use up to 100 output groups.");
    return groups.map((group) => parsePageRange(group, count));
  }
  if (!Number.isInteger(count) || count < 1 || count > 100)
    throw new Error("Use 1–100 pages.");
  const size = mode === "each" ? 1 : every;
  if (!Number.isInteger(size) || size < 1 || size > count)
    throw new Error(`Group size must be between 1 and ${count}.`);
  return Array.from({ length: Math.ceil(count / size) }, (_, i) =>
    Array.from(
      { length: Math.min(size, count - i * size) },
      (_, j) => i * size + j,
    ),
  );
}
export async function splitPdfDocument(
  file: File,
  mode: SplitMode,
  expression: string,
  every = 1,
) {
  const [source] = await loadPdfFiles([file]);
  const { PDFDocument } = await import("pdf-lib/dist/pdf-lib.esm.js");
  const groups = splitPlan(source.getPageCount(), mode, expression, every);
  const outputs: { name: string; bytes: Uint8Array; pages: number[] }[] = [];
  let total = 0;
  for (const [i, pages] of groups.entries()) {
    const pdf = await PDFDocument.create();
    (await pdf.copyPages(source, pages)).forEach((page) => pdf.addPage(page));
    const bytes = await pdf.save();
    total += bytes.length;
    if (total > 100_000_000)
      throw new Error("Split output exceeds 100 MB. Use fewer pages.");
    outputs.push({
      name: `part-${i + 1}.pdf`,
      bytes,
      pages: pages.map((n) => n + 1),
    });
  }
  return outputs;
}
export function bookletPlan(
  count: number,
  binding: "left" | "right" = "left",
  signature = 0,
): (number | null)[][] {
  if (!Number.isInteger(count) || count < 1 || count > 100)
    throw new Error("Use 1–100 source pages.");
  if (
    signature &&
    (!Number.isInteger(signature) ||
      signature < 4 ||
      signature % 4 !== 0 ||
      signature > 100)
  )
    throw new Error("Signature size must be a multiple of 4, up to 100.");
  const result: (number | null)[][] = [];
  const chunk = signature || Math.ceil(count / 4) * 4;
  for (let start = 0; start < count; start += chunk) {
    const actual = Math.min(chunk, count - start),
      padded = Math.ceil(actual / 4) * 4;
    for (let i = 0; i < padded / 4; i++) {
      for (const pair of [
        [padded - 1 - i * 2, i * 2],
        [i * 2 + 1, padded - 2 - i * 2],
      ]) {
        const mapped = pair.map((index) =>
          index < actual ? start + index : null,
        );
        result.push(binding === "right" ? mapped.reverse() : mapped);
      }
    }
  }
  return result;
}
export type LayoutOptions = {
  paper: "A4" | "Letter";
  binding?: "left" | "right";
  signature?: number;
  perSheet?: number;
  margin?: number;
};
export async function layoutPdfDocument(
  file: File,
  mode: "booklet" | "nup",
  options: LayoutOptions,
) {
  const [source] = await loadPdfFiles([file]);
  const { PDFDocument, degrees } = await import("pdf-lib/dist/pdf-lib.esm.js");
  const output = await PDFDocument.create();
  const perSheet = mode === "booklet" ? 2 : options.perSheet || 2;
  if (![2, 4, 6, 9, 16].includes(perSheet))
    throw new Error("Choose 2, 4, 6, 9 or 16 pages per sheet.");
  const margin = options.margin ?? 18;
  if (!Number.isFinite(margin) || margin < 0 || margin > 72)
    throw new Error("Use a sheet margin between 0 and 72 points.");
  const [width, height] =
    options.paper === "Letter" ? [792, 612] : [841.89, 595.28];
  const [columns, rows] =
    perSheet === 2
      ? [2, 1]
      : perSheet === 4
        ? [2, 2]
        : perSheet === 6
          ? [3, 2]
          : perSheet === 9
            ? [3, 3]
            : [4, 4];
  const plan =
    mode === "booklet"
      ? bookletPlan(source.getPageCount(), options.binding, options.signature)
      : Array.from(
          { length: Math.ceil(source.getPageCount() / perSheet) },
          (_, n) =>
            Array.from({ length: perSheet }, (_, j) =>
              n * perSheet + j < source.getPageCount()
                ? n * perSheet + j
                : null,
            ),
        );
  for (const sheet of plan) {
    const target = output.addPage([width, height]);
    for (const [slot, index] of sheet.entries()) {
      if (index === null) continue;
      const original = source.getPage(index),
        box = original.getCropBox();
      const embedded = await output.embedPage(original, {
        left: box.x,
        bottom: box.y,
        right: box.x + box.width,
        top: box.y + box.height,
      });
      const rotation = ((original.getRotation().angle % 360) + 360) % 360;
      const visibleWidth = rotation % 180 ? box.height : box.width,
        visibleHeight = rotation % 180 ? box.width : box.height;
      const cellWidth = (width - margin * 2) / columns,
        cellHeight = (height - margin * 2) / rows;
      const scale = Math.min(
        (cellWidth - 8) / visibleWidth,
        (cellHeight - 8) / visibleHeight,
      );
      const w = visibleWidth * scale,
        h = visibleHeight * scale;
      const left = margin + (slot % columns) * cellWidth + (cellWidth - w) / 2;
      const bottom =
        height -
        margin -
        (Math.floor(slot / columns) + 1) * cellHeight +
        (cellHeight - h) / 2;
      const positions: Record<number, [number, number]> = {
        0: [left, bottom],
        90: [left, bottom + h],
        180: [left + w, bottom + h],
        270: [left + w, bottom],
      };
      const [x, y] = positions[rotation];
      target.drawPage(embedded, {
        x,
        y,
        width: box.width * scale,
        height: box.height * scale,
        rotate: degrees(-rotation),
      });
    }
  }
  return {
    bytes: await output.save(),
    plan: plan.map((sheet) =>
      sheet.map((index) => (index === null ? null : index + 1)),
    ),
  };
}
export type FormValue = string | boolean | string[];
export type FormField = {
  name: string;
  type: "text" | "checkbox" | "dropdown" | "radio" | "list" | "unsupported";
  value: FormValue;
  options: string[];
  readOnly: boolean;
  multiline: boolean;
};
export async function readPdfForm(file: File): Promise<FormField[]> {
  const [pdf] = await loadPdfFiles([file]);
  const {
    PDFTextField,
    PDFCheckBox,
    PDFDropdown,
    PDFRadioGroup,
    PDFOptionList,
  } = await import("pdf-lib/dist/pdf-lib.esm.js");
  const fields = pdf.getForm().getFields();
  if (fields.length > 1000)
    throw new Error("Use a PDF with up to 1,000 form fields.");
  return fields.map((field) => ({
    name: field.getName(),
    type:
      field instanceof PDFTextField
        ? "text"
        : field instanceof PDFCheckBox
          ? "checkbox"
          : field instanceof PDFDropdown
            ? "dropdown"
            : field instanceof PDFRadioGroup
              ? "radio"
              : field instanceof PDFOptionList
                ? "list"
                : "unsupported",
    value:
      field instanceof PDFTextField
        ? field.getText() || ""
        : field instanceof PDFCheckBox
          ? field.isChecked()
          : field instanceof PDFRadioGroup
            ? field.getSelected() || ""
            : field instanceof PDFDropdown || field instanceof PDFOptionList
              ? field.getSelected()
              : "",
    options:
      field instanceof PDFDropdown ||
      field instanceof PDFOptionList ||
      field instanceof PDFRadioGroup
        ? field.getOptions()
        : [],
    readOnly: field.isReadOnly(),
    multiline: field instanceof PDFTextField && field.isMultiline(),
  }));
}
export async function fillPdfFields(
  pdf: import("pdf-lib").PDFDocument,
  values: Record<string, FormValue>,
  flatten = false,
) {
  const {
    PDFTextField,
    PDFCheckBox,
    PDFDropdown,
    PDFRadioGroup,
    PDFOptionList,
  } = await import("pdf-lib/dist/pdf-lib.esm.js");
  const form = pdf.getForm();
  for (const field of form.getFields()) {
    const name = field.getName();
    if (!Object.hasOwn(values, name) || field.isReadOnly()) continue;
    const value = values[name];
    if (field instanceof PDFTextField) field.setText(String(value));
    else if (field instanceof PDFCheckBox) {
      if (value === true) field.check();
      else field.uncheck();
    } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
      const choices = Array.isArray(value) ? value : [String(value)];
      if (!choices.length || choices.every((v) => !v)) {
        field.clear();
        continue;
      }
      if (choices.some((v) => !field.getOptions().includes(v)))
        throw new Error(`Choose an available value for ${name}.`);
      field.select(choices);
    } else if (field instanceof PDFRadioGroup) {
      if (!value) {
        field.clear();
        continue;
      }
      if (!field.getOptions().includes(String(value)))
        throw new Error(`Choose an available value for ${name}.`);
      field.select(String(value));
    }
  }
  try {
    form.updateFieldAppearances();
  } catch {
    throw new Error(
      "A form value could not be rendered with the document font. Use supported characters or add text with the editor.",
    );
  }
  if (flatten) form.flatten();
}
