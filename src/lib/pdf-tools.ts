import { PDFDocument, degrees } from "pdf-lib";

export const PAGE_SIZES = { A4: [595.28, 841.89], A3: [841.89, 1190.55], A5: [419.53, 595.28], Letter: [612, 792], Legal: [612, 1008] } as const;
export type PageSize = keyof typeof PAGE_SIZES | "Auto";

async function imageToJpeg(file: File, quality: number) {
  const bmp = await createImageBitmap(file);
  const c = document.createElement("canvas");
  c.width = bmp.width; c.height = bmp.height;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0);
  const blob: Blob = await new Promise((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error("Image could not be read"))), "image/jpeg", quality));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), w: bmp.width, h: bmp.height };
}

/** Fit a w×h box inside maxW×maxH keeping aspect ratio. */
export function fitBox(w: number, h: number, maxW: number, maxH: number) {
  const s = Math.min(maxW / w, maxH / h);
  return { width: w * s, height: h * s };
}

export async function imagesToPdf(files: File[], opts: { size: PageSize; landscape: boolean; margin: number; quality: number }) {
  const doc = await PDFDocument.create();
  for (const f of files) {
    const img = await imageToJpeg(f, opts.quality);
    const emb = await doc.embedJpg(img.bytes);
    let pw: number, ph: number;
    if (opts.size === "Auto") { pw = img.w + opts.margin * 2; ph = img.h + opts.margin * 2; }
    else { const [a, b] = PAGE_SIZES[opts.size]; [pw, ph] = opts.landscape ? [b, a] : [a, b]; }
    const page = doc.addPage([pw, ph]);
    const box = fitBox(img.w, img.h, pw - opts.margin * 2, ph - opts.margin * 2);
    page.drawImage(emb, { x: (pw - box.width) / 2, y: (ph - box.height) / 2, ...box });
  }
  doc.setProducer("Indus PDF"); doc.setCreator("Indus PDF");
  return doc.save();
}

async function load(file: File) {
  try { return await PDFDocument.load(await file.arrayBuffer()); }
  catch (e) {
    if (String(e).includes("encrypted")) throw new Error(`${file.name} is password-protected`);
    throw new Error(`${file.name} is not a valid PDF`);
  }
}

export async function pageCount(file: File) { return (await load(file)).getPageCount(); }

export async function mergePdfs(files: File[]) {
  const out = await PDFDocument.create();
  for (const f of files) {
    const src = await load(f);
    (await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p));
  }
  return out.save();
}

/** Parse "1-3, 5" (1-based) into 0-based page groups. Throws on invalid input. */
export function parseRanges(input: string, total: number): number[][] {
  const groups = input.split(",").map((s) => s.trim()).filter(Boolean).map((part) => {
    const m = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) throw new Error(`"${part}" is not a valid range`);
    const a = Number(m[1]), b = Number(m[2] ?? m[1]);
    if (a < 1 || b > total || a > b) throw new Error(`"${part}" is outside pages 1–${total}`);
    return Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i);
  });
  if (!groups.length) throw new Error("Enter at least one page range");
  return groups;
}

export async function extractPages(file: File, groups: number[][]) {
  const src = await load(file);
  const outs: Uint8Array[] = [];
  for (const g of groups) {
    const d = await PDFDocument.create();
    (await d.copyPages(src, g)).forEach((p) => d.addPage(p));
    outs.push(await d.save());
  }
  return outs;
}

export async function rotatePdf(file: File, angle: number) {
  const d = await load(file);
  d.getPages().forEach((p) => p.setRotation(degrees((p.getRotation().angle + angle) % 360)));
  return d.save();
}

/** Downloads the PDF and keeps a copy in the on-device library. */
export function download(bytes: Uint8Array, name: string) {
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  void import("./file-store").then((m) => m.saveFile(blob, name, "created"));
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const fmtSize = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
