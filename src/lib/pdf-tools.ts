import type { PDFFont, PDFDocument as PDFDocumentType } from "@cantoo/pdf-lib";
import { closePdfDocument, openPdfDocument, renderSinglePage } from "./pdf-render";
import { saveFile, type FileSource } from "./file-store";
import { loadSettings } from "./settings-store";
import {
  exportBlobToDevice,
  fmtSize,
  sanitizeFilename,
  shareBlobFile,
  yieldToMain,
} from "./device-files";

export { fmtSize, sanitizeFilename, shareBlobFile };

let pdfLibPromise: Promise<typeof import("@cantoo/pdf-lib")> | null = null;
function getPdfLib() {
  if (!pdfLibPromise) {
    pdfLibPromise = import("@cantoo/pdf-lib");
  }
  return pdfLibPromise;
}

export const PAGE_SIZES = {
  A4: [595.28, 841.89],
  A3: [841.89, 1190.55],
  A5: [419.53, 595.28],
  Letter: [612, 792],
  Legal: [612, 1008],
} as const;

export type PageSize = keyof typeof PAGE_SIZES | "Auto";
export type ImageFilter = "none" | "grayscale" | "bw" | "enhance";
export type FitMode = "fit" | "fill" | "original";

export interface ImageEditOptions {
  rotation?: 0 | 90 | 180 | 270;
  flipH?: boolean;
  brightness?: number; // -50 to 50
  contrast?: number; // -50 to 50
  filter?: ImageFilter;
}

export interface AdvancedImageItem {
  file: File;
  edits?: ImageEditOptions;
}

function hexToRgbParts(hex: string) {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return {
    r: Number.isFinite(r) ? r : 1,
    g: Number.isFinite(g) ? g : 1,
    b: Number.isFinite(b) ? b : 1,
  };
}

const MAX_IMAGE_EDGE = 2200;

/** Apply canvas edits (rotation, flip, brightness, contrast, document filters) and encode to JPEG. */
export async function processImageToJpeg(
  file: File | Blob,
  quality: number,
  edits?: ImageEditOptions,
  bgColor = "#ffffff",
): Promise<{ bytes: Uint8Array; w: number; h: number }> {
  const bmp = await createImageBitmap(file);
  const rot = edits?.rotation ?? 0;
  const swap = rot === 90 || rot === 270;
  const rawW = swap ? bmp.height : bmp.width;
  const rawH = swap ? bmp.width : bmp.height;
  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(1, rawW, rawH));
  const w = Math.max(1, Math.round(rawW * scale));
  const h = Math.max(1, Math.round(rawH * scale));
  const drawW = Math.max(1, Math.round(bmp.width * scale));
  const drawH = Math.max(1, Math.round(bmp.height * scale));

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) {
    bmp.close();
    throw new Error("Canvas 2D context is unavailable");
  }

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  if (rot) ctx.rotate((rot * Math.PI) / 180);
  if (edits?.flipH) ctx.scale(-1, 1);

  const bright = 100 + (edits?.brightness ?? 0);
  const contr = 100 + (edits?.contrast ?? 0);
  const filter = edits?.filter ?? "none";

  const cssFilters: string[] = [];
  if (bright !== 100) cssFilters.push(`brightness(${bright}%)`);
  if (contr !== 100) cssFilters.push(`contrast(${contr}%)`);
  if (filter === "grayscale") cssFilters.push("grayscale(100%)");
  if (filter === "enhance") cssFilters.push("contrast(125%) saturate(112%) brightness(104%)");
  if (cssFilters.length > 0 && "filter" in ctx) {
    ctx.filter = cssFilters.join(" ");
  }

  ctx.drawImage(bmp, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
  bmp.close();

  if (filter === "bw") {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * (d[i] ?? 0) + 0.587 * (d[i + 1] ?? 0) + 0.114 * (d[i + 2] ?? 0);
      const v = lum > 142 ? 255 : 18;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const blob: Blob = await new Promise((res, rej) =>
    c.toBlob(
      (b) => (b ? res(b) : rej(new Error("Image could not be processed"))),
      "image/jpeg",
      quality,
    ),
  );
  c.width = 0;
  c.height = 0;
  return { bytes: new Uint8Array(await blob.arrayBuffer()), w, h };
}

/** Fit a w×h box inside maxW×maxH keeping aspect ratio. */
export function fitBox(w: number, h: number, maxW: number, maxH: number) {
  const s = Math.min(maxW / w, maxH / h);
  return { width: w * s, height: h * s };
}

function coverBox(w: number, h: number, maxW: number, maxH: number) {
  const s = Math.max(maxW / w, maxH / h);
  return { width: w * s, height: h * s };
}

export async function imagesToPdf(
  files: File[],
  opts: { size: PageSize; landscape: boolean; margin: number; quality: number },
): Promise<Uint8Array> {
  return imagesToPdfAdvanced(
    files.map((file) => ({ file })),
    {
      ...opts,
      imagesPerPage: 1,
      fitMode: "fit",
      background: "#ffffff",
    },
  );
}

export async function imagesToPdfAdvanced(
  items: AdvancedImageItem[],
  opts: {
    size: PageSize;
    landscape: boolean;
    margin: number;
    quality: number;
    imagesPerPage?: 1 | 2 | 4;
    fitMode?: FitMode;
    background?: string;
    title?: string;
  },
): Promise<Uint8Array> {
  if (items.length === 0) throw new Error("Add at least one image");
  const { PDFDocument, rgb } = await getPdfLib();
  const doc = await PDFDocument.create();
  const perPage = opts.imagesPerPage ?? 1;
  const fitMode = opts.fitMode ?? "fit";
  const bg = opts.background ?? "#ffffff";
  const bgParts = hexToRgbParts(bg);
  const bgPdfColor = rgb(bgParts.r, bgParts.g, bgParts.b);

  const encoded: Array<{
    emb: Awaited<ReturnType<PDFDocumentType["embedJpg"]>>;
    w: number;
    h: number;
  }> = [];
  for (const item of items) {
    const img = await processImageToJpeg(item.file, opts.quality, item.edits, bg);
    const emb = await doc.embedJpg(img.bytes);
    encoded.push({ emb, w: img.w, h: img.h });
    await yieldToMain();
  }

  if (perPage === 1) {
    for (const { emb, w, h } of encoded) {
      let pw: number;
      let ph: number;
      if (opts.size === "Auto") {
        pw = w + opts.margin * 2;
        ph = h + opts.margin * 2;
      } else {
        const [a, b] = PAGE_SIZES[opts.size];
        [pw, ph] = opts.landscape ? [b, a] : [a, b];
      }
      const page = doc.addPage([pw, ph]);
      if (bg.toLowerCase() !== "#ffffff") {
        page.drawRectangle({ x: 0, y: 0, width: pw, height: ph, color: bgPdfColor });
      }
      const availW = Math.max(10, pw - opts.margin * 2);
      const availH = Math.max(10, ph - opts.margin * 2);
      const box =
        fitMode === "fill"
          ? coverBox(w, h, availW, availH)
          : fitMode === "original"
            ? { width: Math.min(w, availW), height: Math.min(h, availH) }
            : fitBox(w, h, availW, availH);
      page.drawImage(emb, {
        x: (pw - box.width) / 2,
        y: (ph - box.height) / 2,
        ...box,
      });
    }
  } else {
    const baseSize = opts.size === "Auto" ? PAGE_SIZES.A4 : PAGE_SIZES[opts.size];
    const [pw, ph] = opts.landscape ? [baseSize[1], baseSize[0]] : [baseSize[0], baseSize[1]];
    const cols = perPage === 4 ? 2 : 1;
    const rows = perPage === 4 ? 2 : 2;
    const gap = Math.max(8, opts.margin * 0.5);
    const cellW = (pw - opts.margin * 2 - gap * (cols - 1)) / cols;
    const cellH = (ph - opts.margin * 2 - gap * (rows - 1)) / rows;

    for (let i = 0; i < encoded.length; i += perPage) {
      const page = doc.addPage([pw, ph]);
      if (bg.toLowerCase() !== "#ffffff") {
        page.drawRectangle({ x: 0, y: 0, width: pw, height: ph, color: bgPdfColor });
      }
      for (let slot = 0; slot < perPage; slot++) {
        const item = encoded[i + slot];
        if (!item) break;
        const col = slot % cols;
        const row = Math.floor(slot / cols);
        const cellX = opts.margin + col * (cellW + gap);
        const cellY = ph - opts.margin - (row + 1) * cellH - row * gap;
        const box =
          fitMode === "fill"
            ? coverBox(item.w, item.h, cellW, cellH)
            : fitBox(item.w, item.h, cellW, cellH);
        page.drawImage(item.emb, {
          x: cellX + (cellW - box.width) / 2,
          y: cellY + (cellH - box.height) / 2,
          ...box,
        });
      }
    }
  }

  if (opts.title?.trim()) doc.setTitle(opts.title.trim());
  doc.setProducer("Indus PDF");
  doc.setCreator("Indus PDF");
  return doc.save();
}

async function readBlobArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === "function") {
    return blob.arrayBuffer();
  }
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload = () => res(reader.result as ArrayBuffer);
    reader.onerror = () => rej(reader.error ?? new Error("Failed to read file bytes"));
    reader.readAsArrayBuffer(blob);
  });
}

export const MAX_CLIENT_FILE_BYTES = 150 * 1024 * 1024; // 150 MB browser safety limit

export async function loadPdfDoc(file: File | Blob, password?: string): Promise<PDFDocumentType> {
  if (file.size === 0) {
    throw new Error(`${file instanceof File ? file.name : "File"} is empty (0 bytes)`);
  }
  if (file.size > MAX_CLIENT_FILE_BYTES) {
    throw new Error(
      `${file instanceof File ? file.name : "File"} exceeds the 150 MB browser memory limit.`,
    );
  }
  const { PDFDocument } = await getPdfLib();
  const bytes = await readBlobArrayBuffer(file);
  try {
    return await PDFDocument.load(bytes, password ? { password } : undefined);
  } catch (e) {
    const msg = String(e).toLowerCase();
    if (msg.includes("password") || msg.includes("encrypt")) {
      throw new Error(
        password
          ? "Incorrect password for this PDF."
          : `${file instanceof File ? file.name : "This PDF"} is password-protected. Unlock it first or provide its password.`,
      );
    }
    throw new Error(`${file instanceof File ? file.name : "File"} is not a valid PDF`);
  }
}

export async function pageCount(file: File, password?: string): Promise<number> {
  return (await loadPdfDoc(file, password)).getPageCount();
}

export async function mergePdfs(
  items: Array<{ file: File; password?: string } | File>,
): Promise<Uint8Array> {
  if (items.length < 2) throw new Error("Select at least 2 PDF files to merge");
  const { PDFDocument } = await getPdfLib();
  const out = await PDFDocument.create();
  for (const item of items) {
    const file = item instanceof File ? item : item.file;
    const pwd = item instanceof File ? undefined : item.password;
    const src = await loadPdfDoc(file, pwd);
    const copied = await out.copyPages(src, src.getPageIndices());
    copied.forEach((p) => out.addPage(p));
  }
  out.setProducer("Indus PDF");
  out.setCreator("Indus PDF");
  return out.save();
}

/** Parse "1-3, 5" (1-based) into 0-based page groups. Throws on invalid input. */
export function parseRanges(input: string, total: number): number[][] {
  const groups = input
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
      if (!m) throw new Error(`"${part}" is not a valid range`);
      const a = Number(m[1]);
      const b = Number(m[2] ?? m[1]);
      if (a < 1 || b > total || a > b) throw new Error(`"${part}" is outside pages 1–${total}`);
      return Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i);
    });
  if (!groups.length) throw new Error("Enter at least one page range");
  return groups;
}

export async function extractPages(file: File, groups: number[][]): Promise<Uint8Array[]> {
  const { PDFDocument } = await getPdfLib();
  const src = await loadPdfDoc(file);
  const outs: Uint8Array[] = [];
  for (const g of groups) {
    const d = await PDFDocument.create();
    const pages = await d.copyPages(src, g);
    pages.forEach((p) => d.addPage(p));
    d.setProducer("Indus PDF");
    outs.push(await d.save());
  }
  return outs;
}

export async function rotatePdf(file: File, angle: number): Promise<Uint8Array> {
  const { degrees } = await getPdfLib();
  const d = await loadPdfDoc(file);
  d.getPages().forEach((p) => p.setRotation(degrees((p.getRotation().angle + angle + 360) % 360)));
  return d.save();
}

export type PageOp =
  | { kind: "page"; pageIndex: number; rotate: number }
  | { kind: "blank"; width?: number; height?: number };

export async function organizePdfPages(file: File, ops: PageOp[]): Promise<Uint8Array> {
  if (ops.length === 0) throw new Error("Keep at least one page in the document");
  const { PDFDocument, degrees } = await getPdfLib();
  const src = await loadPdfDoc(file);
  const out = await PDFDocument.create();
  const firstPage = src.getPage(0);
  const defaultSize = firstPage ? firstPage.getSize() : { width: 595.28, height: 841.89 };

  for (const op of ops) {
    if (op.kind === "blank") {
      out.addPage([op.width ?? defaultSize.width, op.height ?? defaultSize.height]);
    } else {
      const [copied] = await out.copyPages(src, [op.pageIndex]);
      if (copied) {
        if (op.rotate) {
          copied.setRotation(degrees((copied.getRotation().angle + op.rotate + 360) % 360));
        }
        out.addPage(copied);
      }
    }
  }
  out.setProducer("Indus PDF");
  return out.save();
}

export async function textToPdf(
  body: string,
  opts: {
    title?: string;
    fontName?: "Helvetica" | "TimesRoman" | "Courier";
    fontSize?: number;
    lineHeight?: number;
    pageSize?: Exclude<PageSize, "Auto">;
    margin?: number;
    includePageNumbers?: boolean;
  },
): Promise<Uint8Array> {
  const cleanBody = body.replace(/\r\n/g, "\n");
  if (!cleanBody.trim() && !opts.title?.trim()) {
    throw new Error("Enter some text to convert to PDF");
  }

  const { PDFDocument, StandardFonts, rgb } = await getPdfLib();
  const doc = await PDFDocument.create();
  const fontKey =
    opts.fontName === "TimesRoman"
      ? StandardFonts.TimesRoman
      : opts.fontName === "Courier"
        ? StandardFonts.Courier
        : StandardFonts.Helvetica;
  const boldKey =
    opts.fontName === "TimesRoman"
      ? StandardFonts.TimesRomanBold
      : opts.fontName === "Courier"
        ? StandardFonts.CourierBold
        : StandardFonts.HelveticaBold;

  const font = await doc.embedFont(fontKey);
  const boldFont = await doc.embedFont(boldKey);
  const fontSize = opts.fontSize ?? 12;
  const lineSpacing = fontSize * (opts.lineHeight ?? 1.45);
  const margin = opts.margin ?? 50;
  const [pw, ph] = PAGE_SIZES[opts.pageSize ?? "A4"];
  const maxWidth = pw - margin * 2;

  const wrapParagraph = (text: string, f: PDFFont, size: number): string[] => {
    if (!text) return [""];
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (f.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (f.widthOfTextAtSize(word, size) <= maxWidth) {
          current = word;
        } else {
          let chunk = "";
          for (const ch of word) {
            if (f.widthOfTextAtSize(chunk + ch, size) > maxWidth) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  let page = doc.addPage([pw, ph]);
  let y = ph - margin;

  if (opts.title?.trim()) {
    const titleSize = fontSize + 6;
    const titleLines = wrapParagraph(opts.title.trim(), boldFont, titleSize);
    for (const line of titleLines) {
      page.drawText(line, {
        x: margin,
        y: y - titleSize,
        size: titleSize,
        font: boldFont,
        color: rgb(0.09, 0.13, 0.2),
      });
      y -= titleSize * 1.35;
    }
    y -= 10;
  }

  for (const para of cleanBody.split("\n")) {
    const wrapped = wrapParagraph(para, font, fontSize);
    for (const line of wrapped) {
      if (y - lineSpacing < margin + 18) {
        page = doc.addPage([pw, ph]);
        y = ph - margin;
      }
      if (line) {
        page.drawText(line, {
          x: margin,
          y: y - fontSize,
          size: fontSize,
          font,
          color: rgb(0.12, 0.14, 0.2),
        });
      }
      y -= lineSpacing;
    }
  }

  if (opts.includePageNumbers) {
    const allPages = doc.getPages();
    allPages.forEach((p, idx) => {
      const label = `Page ${idx + 1} of ${allPages.length}`;
      const w = font.widthOfTextAtSize(label, 9);
      p.drawText(label, { x: (pw - w) / 2, y: 24, size: 9, font, color: rgb(0.45, 0.5, 0.6) });
    });
  }

  if (opts.title?.trim()) doc.setTitle(opts.title.trim());
  doc.setProducer("Indus PDF");
  doc.setCreator("Indus PDF");
  return doc.save();
}

export interface CompressResult {
  bytes: Uint8Array;
  originalSize: number;
  compressedSize: number;
  savedBytes: number;
  savedPercent: number;
  pages: number;
  tookMs: number;
}

/** Real PDF compression by rasterizing/re-encoding heavy pages at configured scale & JPEG quality. */
export async function compressPdf(
  file: File,
  opts: { scale: number; quality: number; stripMetadata?: boolean },
  onProgress?: (done: number, total: number) => void,
): Promise<CompressResult> {
  const start = performance.now();
  const originalSize = file.size;
  const { PDFDocument } = await getPdfLib();
  const pdfProxy = await openPdfDocument(file);
  const total = pdfProxy.numPages;
  const out = await PDFDocument.create();

  try {
    for (let i = 1; i <= total; i++) {
      const page = await pdfProxy.getPage(i);
      const baseViewport = page.getViewport({ scale: 1 });
      const rendered = await renderSinglePage(pdfProxy, i, opts.scale, "image/jpeg", opts.quality);
      const res = await fetch(rendered.dataUrl);
      const jpgBytes = new Uint8Array(await res.arrayBuffer());
      const emb = await out.embedJpg(jpgBytes);
      const outPage = out.addPage([baseViewport.width, baseViewport.height]);
      outPage.drawImage(emb, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });
      page.cleanup();
      onProgress?.(i, total);
      await yieldToMain();
    }
  } finally {
    await closePdfDocument(pdfProxy);
  }

  if (opts.stripMetadata) {
    out.setTitle("");
    out.setAuthor("");
    out.setSubject("");
    out.setKeywords([]);
  }
  out.setProducer("Indus PDF");
  const bytes = await out.save({ useObjectStreams: true });
  const compressedSize = bytes.length;
  const savedBytes = originalSize - compressedSize;
  const savedPercent = originalSize > 0 ? Math.round((savedBytes / originalSize) * 100) : 0;

  return {
    bytes,
    originalSize,
    compressedSize,
    savedBytes,
    savedPercent,
    pages: total,
    tookMs: Math.round(performance.now() - start),
  };
}

export async function addWatermark(
  file: File,
  opts: {
    text: string;
    opacity: number;
    fontSize: number;
    angle: number;
    colorHex: string;
    position: "diagonal" | "center" | "top" | "bottom";
  },
): Promise<Uint8Array> {
  if (!opts.text.trim()) throw new Error("Enter watermark text");
  const { StandardFonts, degrees, rgb } = await getPdfLib();
  const doc = await loadPdfDoc(file);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const colorParts = hexToRgbParts(opts.colorHex);
  const color = rgb(colorParts.r, colorParts.g, colorParts.b);

  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(opts.text, opts.fontSize);
    const angle = opts.position === "diagonal" ? opts.angle : 0;
    const rad = (angle * Math.PI) / 180;
    let x = (width - tw * Math.cos(rad)) / 2;
    let y = (height - tw * Math.sin(rad)) / 2;
    if (opts.position === "top") {
      x = (width - tw) / 2;
      y = height - 42;
    } else if (opts.position === "bottom") {
      x = (width - tw) / 2;
      y = 32;
    }
    page.drawText(opts.text, {
      x,
      y,
      size: opts.fontSize,
      font,
      color,
      opacity: opts.opacity,
      rotate: degrees(angle),
    });
  }
  return doc.save();
}

export async function addPageNumbersAndHeaders(
  file: File,
  opts: {
    format: "num" | "of" | "slash";
    position: "bottom-center" | "bottom-right" | "bottom-left" | "top-right" | "top-center";
    headerText?: string;
    footerText?: string;
    fontSize?: number;
    startFrom?: number;
  },
): Promise<Uint8Array> {
  const { StandardFonts, rgb } = await getPdfLib();
  const doc = await loadPdfDoc(file);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const total = pages.length;
  const size = opts.fontSize ?? 10;
  const start = opts.startFrom ?? 1;
  const color = rgb(0.3, 0.35, 0.45);

  pages.forEach((page, i) => {
    const { width, height } = page.getSize();
    const num = start + i;
    const label =
      opts.format === "of"
        ? `Page ${num} of ${total + start - 1}`
        : opts.format === "slash"
          ? `${num} / ${total + start - 1}`
          : `${num}`;
    const lw = font.widthOfTextAtSize(label, size);
    const margin = 28;
    const isTop = opts.position.startsWith("top");
    const y = isTop ? height - 24 : 20;
    let x = (width - lw) / 2;
    if (opts.position.endsWith("right")) x = width - lw - margin;
    if (opts.position.endsWith("left")) x = margin;

    page.drawText(label, { x, y, size, font, color });

    if (opts.headerText?.trim()) {
      page.drawText(opts.headerText.trim(), {
        x: margin,
        y: height - 24,
        size,
        font,
        color,
      });
    }
    if (opts.footerText?.trim()) {
      page.drawText(opts.footerText.trim(), {
        x: margin,
        y: 20,
        size,
        font,
        color,
      });
    }
  });
  return doc.save();
}

export interface SignaturePlacement {
  pageIndex: number; // 0-based
  imagePngBytes: Uint8Array;
  xPct: number; // 0..1 from left
  yPct: number; // 0..1 from top
  wPct: number; // 0..1 of page width
  caption?: string;
}

export async function signPdf(file: File, placements: SignaturePlacement[]): Promise<Uint8Array> {
  if (placements.length === 0) throw new Error("Place at least one signature on the document");
  const { StandardFonts, rgb } = await getPdfLib();
  const doc = await loadPdfDoc(file);
  const font = await doc.embedFont(StandardFonts.Helvetica);

  for (const pl of placements) {
    const page = doc.getPage(pl.pageIndex);
    if (!page) continue;
    const { width, height } = page.getSize();
    const emb = await doc.embedPng(pl.imagePngBytes);
    const sigW = Math.max(40, width * pl.wPct);
    const sigH = sigW * (emb.height / emb.width);
    const x = Math.min(Math.max(0, width * pl.xPct), width - sigW);
    const yFromTop = height * pl.yPct;
    const y = Math.min(Math.max(18, height - yFromTop - sigH), height - sigH);

    page.drawImage(emb, { x, y, width: sigW, height: sigH });

    if (pl.caption?.trim()) {
      page.drawText(pl.caption.trim(), {
        x,
        y: Math.max(6, y - 12),
        size: 8.5,
        font,
        color: rgb(0.25, 0.3, 0.4),
      });
    }
  }
  return doc.save();
}

export async function protectPdf(
  file: File,
  opts: {
    userPassword: string;
    ownerPassword?: string;
    allowPrint?: boolean;
    allowCopy?: boolean;
    allowModify?: boolean;
  },
): Promise<Uint8Array> {
  if (!opts.userPassword) throw new Error("Enter a password to protect the PDF");
  const doc = await loadPdfDoc(file);
  doc.encrypt({
    userPassword: opts.userPassword,
    ownerPassword: opts.ownerPassword?.trim() || opts.userPassword,
    permissions: {
      printing: opts.allowPrint ? "highResolution" : false,
      copying: opts.allowCopy ?? false,
      modifying: opts.allowModify ?? false,
      annotating: opts.allowModify ?? false,
      fillingForms: true,
      contentAccessibility: true,
      documentAssembly: opts.allowModify ?? false,
    },
  });
  return doc.save();
}

export async function unlockPdf(file: File, password: string): Promise<Uint8Array> {
  if (!password) throw new Error("Enter the current PDF password");
  const { PDFDocument } = await getPdfLib();
  const src = await loadPdfDoc(file, password);
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, src.getPageIndices());
  pages.forEach((p) => out.addPage(p));
  out.setProducer("Indus PDF");
  return out.save();
}

export interface PdfInfoSummary {
  pageCount: number;
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  isEncrypted: boolean;
  firstPageSize: string;
}

export async function getPdfInfo(file: File, password?: string): Promise<PdfInfoSummary> {
  const doc = await loadPdfDoc(file, password);
  const first = doc.getPage(0)?.getSize();
  return {
    pageCount: doc.getPageCount(),
    title: doc.getTitle() ?? "",
    author: doc.getAuthor() ?? "",
    subject: doc.getSubject() ?? "",
    keywords: doc.getKeywords() ?? "",
    creator: doc.getCreator() ?? "",
    producer: doc.getProducer() ?? "",
    isEncrypted: doc.isEncrypted,
    firstPageSize: first ? `${Math.round(first.width)} × ${Math.round(first.height)} pt` : "—",
  };
}

export async function updatePdfMetadata(
  file: File,
  meta: { title?: string; author?: string; subject?: string; keywords?: string },
  clearAll = false,
): Promise<Uint8Array> {
  const { StandardFonts, rgb } = await getPdfLib();
  const doc = await loadPdfDoc(file);
  if (clearAll) {
    doc.setTitle("");
    doc.setAuthor("");
    doc.setSubject("");
    doc.setKeywords([]);
    doc.setCreator("");
    doc.setProducer("");
  } else {
    if (meta.title !== undefined) doc.setTitle(meta.title);
    if (meta.author !== undefined) doc.setAuthor(meta.author);
    if (meta.subject !== undefined) doc.setSubject(meta.subject);
    if (meta.keywords !== undefined) {
      doc.setKeywords(
        meta.keywords
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      );
    }
    doc.setProducer("Indus PDF");
  }
  return doc.save();
}

export interface RedactBox {
  pageIndex: number; // 0-based
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

/**
 * Permanently redacts boxes by rendering pages to high-res bitmaps, burning opaque black bars
 * over the target regions, and rebuilding the PDF so underlying text/vectors cannot be recovered.
 */
export async function redactPdfPages(
  file: File,
  boxes: RedactBox[],
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> {
  if (boxes.length === 0) throw new Error("Draw at least one redaction box");
  const { PDFDocument } = await getPdfLib();
  const pdfProxy = await openPdfDocument(file);
  const total = pdfProxy.numPages;
  const out = await PDFDocument.create();

  try {
    for (let i = 1; i <= total; i++) {
      const page = await pdfProxy.getPage(i);
      const baseViewport = page.getViewport({ scale: 1 });
      const pageBoxes = boxes.filter((b) => b.pageIndex === i - 1);

      const rendered = await renderSinglePage(pdfProxy, i, 2.0, "image/png");
      const img = await createImageBitmap(await (await fetch(rendered.dataUrl)).blob());
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");
      ctx.drawImage(img, 0, 0);
      img.close();

      if (pageBoxes.length > 0) {
        ctx.fillStyle = "#000000";
        for (const b of pageBoxes) {
          ctx.fillRect(b.xPct * c.width, b.yPct * c.height, b.wPct * c.width, b.hPct * c.height);
        }
      }

      const blob: Blob = await new Promise((res, rej) =>
        c.toBlob(
          (bl) => (bl ? res(bl) : rej(new Error("Redaction render failed"))),
          "image/jpeg",
          0.92,
        ),
      );
      c.width = 0;
      c.height = 0;
      const emb = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      const outPage = out.addPage([baseViewport.width, baseViewport.height]);
      outPage.drawImage(emb, {
        x: 0,
        y: 0,
        width: baseViewport.width,
        height: baseViewport.height,
      });
      page.cleanup();
      onProgress?.(i, total);
      await yieldToMain();
    }
  } finally {
    await closePdfDocument(pdfProxy);
  }
  out.setProducer("Indus PDF");
  return out.save();
}

export async function zipEntries(
  entries: Array<{ name: string; data: Uint8Array | Blob }>,
): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  for (const e of entries) {
    zip.file(e.name, e.data);
  }
  return zip.generateAsync({ type: "blob" });
}

/** Downloads/exports the file and optionally keeps a copy in the on-device library. */
export function download(
  bytes: Uint8Array | Blob,
  name: string,
  opts?: { source?: FileSource; saveToLibrary?: boolean; mimeType?: string },
) {
  const safeName = sanitizeFilename(name);
  const mime =
    opts?.mimeType ??
    (safeName.toLowerCase().endsWith(".zip") ? "application/zip" : "application/pdf");
  const blob = bytes instanceof Blob ? bytes : new Blob([bytes as BlobPart], { type: mime });
  const shouldSave = opts?.saveToLibrary ?? loadSettings().autoSaveToLibrary;
  if (shouldSave) {
    void saveFile(blob, safeName, opts?.source ?? "created");
  }
  void exportBlobToDevice(blob, safeName);
}
