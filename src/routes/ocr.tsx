import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Copy, FileText, Download, ScanText } from "lucide-react";
import {
  ToolShell,
  DropZone,
  ActionButton,
  Msg,
  ProgressBar,
  ResultCard,
} from "@/components/tool-shell";
import { extractPdfText } from "@/lib/pdf-render";
import { OCR_LANGUAGES, runOcrOnImage, runOcrOnPdf, type OcrLanguageCode } from "@/lib/ocr-tools";
import { textToPdf, download } from "@/lib/pdf-tools";
import { toast } from "sonner";

export const Route = createFileRoute("/ocr")({
  head: () => ({
    meta: [
      { title: "OCR & Extract Text — INDUS PDF" },
      {
        name: "description",
        content:
          "Extract embedded text from digital PDFs or run multi-language OCR on scanned PDFs and photos.",
      },
    ],
  }),
  component: OcrPage,
});

function OcrPage() {
  const [file, setFile] = useState<File | null>(null);
  const [lang, setLang] = useState<OcrLanguageCode>("eng");
  const [text, setText] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [statusLabel, setStatusLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string }>({});
  const [pdfOut, setPdfOut] = useState<{ bytes: Uint8Array; name: string } | null>(null);

  const isPdf = file
    ? file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
    : false;

  const pick = (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setText("");
    setPdfOut(null);
    setMsg({});
  };

  const runFastExtract = async () => {
    if (!file || !isPdf) return;
    setBusy(true);
    setMsg({});
    setProgress(10);
    setStatusLabel("Extracting embedded text…");
    try {
      const pages = await extractPdfText(file, {
        onProgress: (d, t) => setProgress(Math.round((d / t) * 100)),
      });
      const combined = pages
        .map((p) => (pages.length > 1 ? `--- Page ${p.pageNumber} ---\n${p.text}` : p.text))
        .join("\n\n")
        .trim();
      if (!combined) {
        setMsg({
          error:
            "No embedded text found (this looks like a scanned PDF). Click 'Run OCR Recognition' to read text from the page images.",
        });
      }
      setText(combined);
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Text extraction failed" });
    }
    setProgress(null);
    setBusy(false);
  };

  const runOcr = async () => {
    if (!file) return;
    setBusy(true);
    setMsg({});
    setProgress(2);
    setStatusLabel("Starting OCR engine…");
    try {
      const res = isPdf
        ? await runOcrOnPdf(file, lang, (pct, st) => {
            setProgress(pct);
            setStatusLabel(st);
          })
        : await runOcrOnImage(file, lang, (pct, st) => {
            setProgress(pct);
            setStatusLabel(st);
          });
      setText(res.fullText);
      if (!res.fullText.trim()) {
        setMsg({ error: "No readable text detected. Try a clearer image or different language." });
      }
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "OCR failed" });
    }
    setProgress(null);
    setBusy(false);
  };

  const copyText = async () => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    toast.success("Copied extracted text to clipboard");
  };

  const exportTxt = () => {
    if (!text) return;
    const base = (file?.name ?? "indus-ocr").replace(/\.[^.]+$/, "");
    download(new Blob([text], { type: "text/plain" }), `${base}-ocr.txt`, {
      mimeType: "text/plain",
      saveToLibrary: true,
    });
  };

  const exportTextPdf = async () => {
    if (!text) return;
    setBusy(true);
    try {
      const base = (file?.name ?? "indus-ocr").replace(/\.[^.]+$/, "");
      const bytes = await textToPdf(text, { title: base, includePageNumbers: true });
      const name = `${base}-searchable.pdf`;
      download(bytes, name);
      setPdfOut({ bytes, name });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Failed to save PDF" });
    }
    setBusy(false);
  };

  return (
    <ToolShell
      title="OCR & Extract Text"
      subtitle="Extract selectable text from digital PDFs instantly, or run on-device OCR on scanned documents and photos."
    >
      <DropZone
        accept="application/pdf,image/*"
        libraryKind="ANY"
        onFiles={pick}
        label={
          file ? `${file.name} — choose another PDF or image` : "Select a PDF or Image for OCR"
        }
      />

      {file && (
        <div className="space-y-4 rounded-3xl border bg-card p-5 shadow-soft">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-medium text-muted-foreground">
              OCR Language
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as OcrLanguageCode)}
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
              >
                {OCR_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-end gap-2">
              {isPdf && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={runFastExtract}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border bg-background px-4 py-2.5 text-xs font-semibold hover:bg-muted disabled:opacity-50"
                >
                  <FileText className="h-4 w-4 text-primary" /> Fast Text Extract
                </button>
              )}
              <ActionButton disabled={busy} onClick={runOcr} className="flex-1 py-2.5!">
                <span className="inline-flex items-center justify-center gap-1.5">
                  <ScanText className="h-4 w-4" /> {busy ? "Scanning…" : "Run OCR"}
                </span>
              </ActionButton>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Note: First-time OCR for a language downloads its trained model (~2–10 MB) once and
            caches it locally.
          </p>
        </div>
      )}

      {progress !== null && <ProgressBar value={progress} label={statusLabel} />}

      {text && (
        <div className="space-y-3 rounded-3xl border bg-card p-5 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold">Recognized Text ({text.length} chars)</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copyText}
                className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
              <button
                type="button"
                onClick={exportTxt}
                className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted"
              >
                <Download className="h-3.5 w-3.5" /> Export .TXT
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={exportTextPdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-1.5 text-xs font-semibold text-primary-foreground"
              >
                Save as PDF
              </button>
            </div>
          </div>
          <textarea
            rows={12}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full rounded-2xl border bg-background p-3.5 text-sm leading-relaxed text-foreground outline-hidden focus:border-primary"
          />
        </div>
      )}

      {pdfOut && <ResultCard fileName={pdfOut.name} bytes={pdfOut.bytes} />}
      <Msg {...msg} />
    </ToolShell>
  );
}
