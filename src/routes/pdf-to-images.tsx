import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Download, Archive } from "lucide-react";
import {
  ToolShell,
  DropZone,
  ActionButton,
  Msg,
  ProgressBar,
  ResultCard,
} from "@/components/tool-shell";
import { renderPdfPages, type RenderedPage } from "@/lib/pdf-render";
import { download, zipEntries } from "@/lib/pdf-tools";

export const Route = createFileRoute("/pdf-to-images")({
  head: () => ({
    meta: [
      { title: "PDF to Images — INDUS PDF" },
      {
        name: "description",
        content:
          "Convert PDF pages into crisp PNG or JPG images and download individually or as a ZIP archive.",
      },
    ],
  }),
  component: PdfToImagesPage,
});

function PdfToImagesPage() {
  const [file, setFile] = useState<File | null>(null);
  const [format, setFormat] = useState<"png" | "jpeg">("png");
  const [scale, setScale] = useState(2.0);
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState<RenderedPage[]>([]);
  const [zipOut, setZipOut] = useState<{ blob: Blob; name: string } | null>(null);
  const [msg, setMsg] = useState<{ error?: string }>({});

  const pick = (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setImages([]);
    setZipOut(null);
    setMsg({});
  };

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setMsg({});
    setImages([]);
    setZipOut(null);
    setProgress(5);
    try {
      const rendered = await renderPdfPages(file, {
        scale,
        format: format === "png" ? "image/png" : "image/jpeg",
        quality: 0.92,
        onProgress: (done, total) => setProgress(Math.round((done / total) * 100)),
      });
      setImages(rendered);
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Conversion failed" });
    }
    setProgress(null);
    setBusy(false);
  };

  const downloadOne = async (img: RenderedPage) => {
    if (!file) return;
    const base = file.name.replace(/\.pdf$/i, "");
    const ext = format === "png" ? "png" : "jpg";
    const blob = await (await fetch(img.dataUrl)).blob();
    download(blob, `${base}-page-${img.pageNumber}.${ext}`, {
      mimeType: format === "png" ? "image/png" : "image/jpeg",
    });
  };

  const downloadAllZip = async () => {
    if (!file || images.length === 0) return;
    setBusy(true);
    try {
      const base = file.name.replace(/\.pdf$/i, "");
      const ext = format === "png" ? "png" : "jpg";
      const entries = await Promise.all(
        images.map(async (img) => ({
          name: `${base}-page-${img.pageNumber}.${ext}`,
          data: await (await fetch(img.dataUrl)).blob(),
        })),
      );
      const zipBlob = await zipEntries(entries);
      const zipName = `${base}-images.zip`;
      download(zipBlob, zipName, { mimeType: "application/zip" });
      setZipOut({ blob: zipBlob, name: zipName });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "ZIP creation failed" });
    }
    setBusy(false);
  };

  return (
    <ToolShell
      title="PDF to Images"
      subtitle="Render every PDF page as high-resolution PNG or JPG images."
    >
      <DropZone
        accept="application/pdf"
        libraryKind="PDF"
        onFiles={pick}
        label={file ? `${file.name} — choose another PDF` : "Select a PDF to convert"}
      />

      {file && (
        <div className="space-y-4 rounded-3xl border bg-card p-5 shadow-soft">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-medium text-muted-foreground">
              Output Format
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as "png" | "jpeg")}
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value="png">PNG (Lossless crisp text)</option>
                <option value="jpeg">JPG (Smaller photo file)</option>
              </select>
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              Resolution Quality
              <select
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
              >
                <option value={1.0}>Standard (1×)</option>
                <option value={1.5}>Sharp (1.5×)</option>
                <option value={2.0}>High HD (2×)</option>
                <option value={3.0}>Ultra Print (3×)</option>
              </select>
            </label>
          </div>
          <ActionButton disabled={busy} onClick={run}>
            {busy ? "Rendering…" : `Convert PDF to ${format.toUpperCase()}`}
          </ActionButton>
        </div>
      )}

      {progress !== null && <ProgressBar value={progress} label="Rendering pages…" />}

      {images.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold">
              {images.length} rendered image{images.length > 1 ? "s" : ""}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={downloadAllZip}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-primary-foreground shadow-glow"
            >
              <Archive className="h-3.5 w-3.5" /> Download All as ZIP
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {images.map((img) => (
              <div
                key={img.pageNumber}
                className="overflow-hidden rounded-2xl border bg-card p-2 shadow-soft"
              >
                <img
                  src={img.dataUrl}
                  alt={`Page ${img.pageNumber}`}
                  className="aspect-[3/4] w-full rounded-xl bg-white object-contain"
                />
                <div className="mt-2 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold">Page {img.pageNumber}</span>
                  <button
                    type="button"
                    onClick={() => void downloadOne(img)}
                    className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1 text-xs font-medium hover:bg-accent"
                  >
                    <Download className="h-3 w-3" /> Save
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {zipOut && (
        <ResultCard
          fileName={zipOut.name}
          bytes={zipOut.blob}
          isPdf={false}
          subtitle={`${images.length} images`}
        />
      )}
      <Msg {...msg} />
    </ToolShell>
  );
}
