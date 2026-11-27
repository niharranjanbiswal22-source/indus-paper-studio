// Browser-only PDF rendering and text extraction via pdfjs-dist.
import type { PDFDocumentProxy } from "pdfjs-dist";

let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null;

async function getPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      return lib;
    });
  }
  return pdfjsPromise;
}

async function toBytes(source: File | Blob | Uint8Array): Promise<Uint8Array> {
  if (source instanceof Uint8Array) return source;
  if (typeof source.arrayBuffer === "function") {
    return new Uint8Array(await source.arrayBuffer());
  }
  const buf = await new Promise<ArrayBuffer>((res, rej) => {
    const reader = new FileReader();
    reader.onload = () => res(reader.result as ArrayBuffer);
    reader.onerror = () => rej(reader.error ?? new Error("Failed to read file bytes"));
    reader.readAsArrayBuffer(source);
  });
  return new Uint8Array(buf);
}

export async function openPdfDocument(
  source: File | Blob | Uint8Array,
  password?: string,
): Promise<PDFDocumentProxy> {
  const pdfjs = await getPdfJs();
  const data = await toBytes(source);
  const task = pdfjs.getDocument({
    data,
    ...(password ? { password } : {}),
  });
  return task.promise;
}

export interface RenderedPage {
  pageNumber: number;
  width: number;
  height: number;
  dataUrl: string;
}

export async function renderSinglePage(
  doc: PDFDocumentProxy,
  pageNumber: number,
  scale = 1.5,
  format: "image/png" | "image/jpeg" = "image/png",
  quality = 0.92,
): Promise<RenderedPage> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context is unavailable");

  if (format === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  const dataUrl = canvas.toDataURL(format, quality);
  page.cleanup();
  return {
    pageNumber,
    width: canvas.width,
    height: canvas.height,
    dataUrl,
  };
}

export async function renderPdfPages(
  source: File | Blob | Uint8Array,
  opts?: {
    scale?: number;
    format?: "image/png" | "image/jpeg";
    quality?: number;
    password?: string;
    onProgress?: (done: number, total: number) => void;
  },
): Promise<RenderedPage[]> {
  const doc = await openPdfDocument(source, opts?.password);
  const total = doc.numPages;
  const out: RenderedPage[] = [];
  try {
    for (let i = 1; i <= total; i++) {
      out.push(
        await renderSinglePage(
          doc,
          i,
          opts?.scale ?? 1.4,
          opts?.format ?? "image/png",
          opts?.quality ?? 0.9,
        ),
      );
      opts?.onProgress?.(i, total);
    }
  } finally {
    await doc.cleanup();
  }
  return out;
}

export interface ExtractedPageText {
  pageNumber: number;
  text: string;
}

export async function extractPdfText(
  source: File | Blob | Uint8Array,
  opts?: { password?: string; onProgress?: (done: number, total: number) => void },
): Promise<ExtractedPageText[]> {
  const doc = await openPdfDocument(source, opts?.password);
  const total = doc.numPages;
  const pages: ExtractedPageText[] = [];
  try {
    for (let i = 1; i <= total; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let currentLine = "";
      let lastY: number | null = null;
      for (const item of content.items) {
        if (!("str" in item)) continue;
        const y = Array.isArray(item.transform) ? Number(item.transform[5]) : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = item.str;
        } else {
          currentLine += (currentLine && item.str ? " " : "") + item.str;
        }
        lastY = y;
      }
      if (currentLine.trim()) lines.push(currentLine.trim());
      pages.push({ pageNumber: i, text: lines.join("\n") });
      page.cleanup();
      opts?.onProgress?.(i, total);
    }
  } finally {
    await doc.cleanup();
  }
  return pages;
}
