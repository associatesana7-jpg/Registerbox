export type PdfAction =
  | "organise"
  | "merge"
  | "split"
  | "extract"
  | "delete"
  | "rotate"
  | "duplicate"
  | "reverse"
  | "compress"
  | "watermark"
  | "number"
  | "crop"
  | "metadata"
  | "flatten";
export const PDF_TOOLS: {
  id: PdfAction;
  name: string;
  detail: string;
  icon: string;
}[] = [
  {
    id: "organise",
    name: "PDF Studio",
    detail: "Reorder, select and rotate pages in one workspace.",
    icon: "▤",
  },
  {
    id: "merge",
    name: "Merge PDF",
    detail: "Combine documents in the order you choose.",
    icon: "▱",
  },
  {
    id: "compress",
    name: "Compress PDF",
    detail: "Make an image-based copy with adjustable quality.",
    icon: "↙",
  },
  {
    id: "split",
    name: "Split PDF",
    detail: "Split by ranges, individual pages or groups of pages.",
    icon: "✂",
  },
  {
    id: "extract",
    name: "Extract pages",
    detail: "Pick pages and save a new document.",
    icon: "↗",
  },
  {
    id: "delete",
    name: "Delete pages",
    detail: "Remove pages you no longer need.",
    icon: "⊖",
  },
  {
    id: "rotate",
    name: "Rotate pages",
    detail: "Turn selected pages in 90° steps.",
    icon: "↻",
  },
  {
    id: "duplicate",
    name: "Duplicate pages",
    detail: "Copy a page within your document.",
    icon: "⊕",
  },
  {
    id: "reverse",
    name: "Reverse pages",
    detail: "Turn the last page into the first.",
    icon: "⇅",
  },
  {
    id: "watermark",
    name: "Add watermark",
    detail: "Stamp your own text across selected pages.",
    icon: "W",
  },
  {
    id: "number",
    name: "Page numbers",
    detail: "Add a simple numbered footer.",
    icon: "#",
  },
  {
    id: "crop",
    name: "Crop PDF",
    detail: "Trim the visible edges by a set margin.",
    icon: "⌗",
  },
  {
    id: "metadata",
    name: "Remove metadata",
    detail: "Remove document information and XMP metadata.",
    icon: "ⓘ",
  },
  {
    id: "flatten",
    name: "Flatten forms",
    detail: "Turn existing form values into page content.",
    icon: "▧",
  },
];

export const ADVANCED_PDF_TOOLS = [
  {
    id: "editor",
    name: "PDF Editor",
    detail: "Add text, images and shapes, edit pages and fill forms.",
    icon: "✎",
  },
  {
    id: "annotate",
    name: "Annotate PDF",
    detail: "Highlight, underline, draw and add comments.",
    icon: "☷",
  },
  {
    id: "sign",
    name: "Sign PDF",
    detail: "Draw, type or upload a visual signature.",
    icon: "〰",
  },
  {
    id: "fill",
    name: "Fill PDF forms",
    detail: "Complete text fields, checkboxes and choice fields.",
    icon: "☑",
  },
  {
    id: "lossless",
    name: "Lossless PDF compression",
    detail: "Optimise file structure while preserving text and images.",
    icon: "↙",
  },
  {
    id: "protect",
    name: "Protect PDF",
    detail: "Encrypt your document with an AES-256 opening password.",
    icon: "▣",
  },
  {
    id: "unlock",
    name: "Unlock PDF",
    detail: "Remove encryption using the password you know.",
    icon: "⚿",
  },
  {
    id: "change-password",
    name: "Change PDF password",
    detail: "Replace a known document password and permissions.",
    icon: "⚿",
  },
  {
    id: "permissions",
    name: "PDF permissions",
    detail: "Set owner-password restrictions for supported readers.",
    icon: "☷",
  },
  {
    id: "redact",
    name: "Secure PDF redaction",
    detail: "Permanently burn in redactions and rebuild a clean PDF.",
    icon: "▬",
  },
  {
    id: "compare",
    name: "Compare PDFs",
    detail: "Side-by-side, overlay, blink and pixel-difference views.",
    icon: "▥",
  },
  {
    id: "booklet",
    name: "PDF Booklet Maker",
    detail: "Arrange sheets for folding, binding and duplex printing.",
    icon: "▱",
  },
  {
    id: "nup",
    name: "Pages per sheet",
    detail: "Place 2, 4, 6, 9 or 16 pages on one sheet.",
    icon: "▦",
  },
  {
    id: "inspect",
    name: "PDF document inspector",
    detail: "Inspect pages, fonts, images, attachments and document metadata.",
    icon: "ⓘ",
  },
] as const;
export type AdvancedPdfAction = (typeof ADVANCED_PDF_TOOLS)[number]["id"];
export const isAdvancedPdfAction = (id?: string): id is AdvancedPdfAction =>
  ADVANCED_PDF_TOOLS.some((tool) => tool.id === id);
export const ALL_PDF_TOOLS = [...PDF_TOOLS, ...ADVANCED_PDF_TOOLS];
