// Browser-only OCR via tesseract.js + pdfjs-dist page rendering.
import { closePdfDocument, openPdfDocument, renderSinglePage } from "./pdf-render";
import { yieldToMain } from "./device-files";

export const OCR_LANGUAGES = [
  { code: "eng", label: "English" },
  { code: "hin", label: "Hindi (हिन्दी)" },
  { code: "spa", label: "Spanish" },
  { code: "fra", label: "French" },
  { code: "deu", label: "German" },
  { code: "ben", label: "Bengali (বাংলা)" },
  { code: "ori", label: "Odia (ଓଡ଼ିଆ)" },
] as const;

export type OcrLanguageCode = (typeof OCR_LANGUAGES)[number]["code"];

export interface OcrResult {
  pages: Array<{ pageNumber: number; text: string; confidence: number }>;
  fullText: string;
}

export async function runOcrOnImage(
  file: File | Blob,
  lang: OcrLanguageCode,
  onProgress?: (pct: number, status: string) => void,
): Promise<OcrResult> {
  const { createWorker } = await import("tesseract.js");
  onProgress?.(5, "Initializing OCR engine…");
  const worker = await createWorker(lang, undefined, {
    logger: (m) => {
      if (typeof m.progress === "number") {
        onProgress?.(Math.round(m.progress * 100), m.status || "Recognizing text…");
      }
    },
  });
  try {
    const {
      data: { text, confidence },
    } = await worker.recognize(file);
    const cleaned = text.trim();
    return {
      pages: [{ pageNumber: 1, text: cleaned, confidence: Math.round(confidence) }],
      fullText: cleaned,
    };
  } finally {
    await worker.terminate();
  }
}

export async function runOcrOnPdf(
  file: File | Blob,
  lang: OcrLanguageCode,
  onProgress?: (pct: number, status: string) => void,
): Promise<OcrResult> {
  const { createWorker } = await import("tesseract.js");
  onProgress?.(2, "Loading PDF pages…");
  const doc = await openPdfDocument(file);
  const total = doc.numPages;

  onProgress?.(8, `Starting ${lang.toUpperCase()} OCR worker…`);
  const worker = await createWorker(lang, undefined, {
    logger: (m) => {
      if (m.status === "loading language traineddata" && typeof m.progress === "number") {
        onProgress?.(Math.round(5 + m.progress * 15), "Downloading language data…");
      }
    },
  });

  const pages: Array<{ pageNumber: number; text: string; confidence: number }> = [];
  try {
    for (let i = 1; i <= total; i++) {
      onProgress?.(Math.round(20 + ((i - 1) / total) * 78), `Scanning page ${i} of ${total}…`);
      const rendered = await renderSinglePage(doc, i, 2.0, "image/jpeg", 0.9);
      const {
        data: { text, confidence },
      } = await worker.recognize(rendered.dataUrl);
      pages.push({
        pageNumber: i,
        text: text.trim(),
        confidence: Math.round(confidence),
      });
      await yieldToMain();
    }
    onProgress?.(100, "OCR complete");
    return {
      pages,
      fullText: pages
        .map((p) => (total > 1 ? `--- Page ${p.pageNumber} ---\n${p.text}` : p.text))
        .join("\n\n"),
    };
  } finally {
    await worker.terminate();
    await closePdfDocument(doc);
  }
}
