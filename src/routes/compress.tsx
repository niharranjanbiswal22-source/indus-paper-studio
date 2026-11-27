import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  ToolShell,
  DropZone,
  ActionButton,
  Msg,
  ProgressBar,
  ResultCard,
} from "@/components/tool-shell";
import { compressPdf, download, fmtSize, pageCount, type CompressResult } from "@/lib/pdf-tools";

export const Route = createFileRoute("/compress")({
  head: () => ({
    meta: [
      { title: "Compress PDF — INDUS PDF" },
      {
        name: "description",
        content:
          "Reduce PDF file size locally with Extreme, Recommended, Low, or Custom compression.",
      },
    ],
  }),
  component: CompressPage,
});

type Preset = "extreme" | "recommended" | "low" | "custom";

const PRESETS: Record<
  Exclude<Preset, "custom">,
  { label: string; desc: string; scale: number; quality: number }
> = {
  extreme: {
    label: "Extreme Compression",
    desc: "Smallest file size (1.0× resolution, 45% JPEG quality)",
    scale: 1.0,
    quality: 0.45,
  },
  recommended: {
    label: "Recommended",
    desc: "Balanced clarity & size (1.4× resolution, 72% JPEG quality)",
    scale: 1.4,
    quality: 0.72,
  },
  low: {
    label: "Low Compression",
    desc: "High visual quality (1.8× resolution, 86% JPEG quality)",
    scale: 1.8,
    quality: 0.86,
  },
};

function CompressPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState(0);
  const [preset, setPreset] = useState<Preset>("recommended");
  const [customScale, setCustomScale] = useState(1.3);
  const [customQuality, setCustomQuality] = useState(0.68);
  const [stripMeta, setStripMeta] = useState(true);
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ res: CompressResult; name: string } | null>(null);
  const [msg, setMsg] = useState<{ error?: string }>({});

  const pick = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setMsg({});
    setResult(null);
    try {
      setPages(await pageCount(f));
      setFile(f);
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Invalid PDF file" });
    }
  };

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setMsg({});
    setResult(null);
    setProgress(2);
    const scale = preset === "custom" ? customScale : PRESETS[preset].scale;
    const quality = preset === "custom" ? customQuality : PRESETS[preset].quality;
    try {
      const res = await compressPdf(
        file,
        { scale, quality, stripMetadata: stripMeta },
        (done, total) => setProgress(Math.round((done / total) * 100)),
      );
      const name = `${file.name.replace(/\.pdf$/i, "")}-compressed.pdf`;
      download(res.bytes, name);
      setResult({ res, name });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Compression failed" });
    }
    setProgress(null);
    setBusy(false);
  };

  return (
    <ToolShell
      title="Compress PDF"
      subtitle="Optimize heavy scanned or image-rich PDFs locally. Exact before/after sizes are measured honestly."
    >
      <DropZone
        accept="application/pdf"
        libraryKind="PDF"
        onFiles={pick}
        label={
          file
            ? `${file.name} (${fmtSize(file.size)} · ${pages} pages) — choose another`
            : "Select a PDF to compress"
        }
      />

      {file && (
        <div className="space-y-4 rounded-3xl border bg-card p-5 shadow-soft">
          <div className="grid gap-2 sm:grid-cols-2">
            {(["extreme", "recommended", "low"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setPreset(k)}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  preset === k
                    ? "border-primary bg-accent text-accent-foreground"
                    : "bg-background hover:bg-muted"
                }`}
              >
                <p className="text-sm font-bold">{PRESETS[k].label}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{PRESETS[k].desc}</p>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPreset("custom")}
              className={`rounded-2xl border p-3.5 text-left transition ${
                preset === "custom"
                  ? "border-primary bg-accent text-accent-foreground"
                  : "bg-background hover:bg-muted"
              }`}
            >
              <p className="text-sm font-bold">Custom Settings</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Dial in exact render scale &amp; JPEG quality
              </p>
            </button>
          </div>

          {preset === "custom" && (
            <div className="grid gap-4 rounded-2xl border bg-background p-4 sm:grid-cols-2">
              <label className="text-xs font-medium text-muted-foreground">
                Resolution Scale ({customScale.toFixed(1)}×)
                <input
                  type="range"
                  min={0.7}
                  max={2.2}
                  step={0.1}
                  value={customScale}
                  onChange={(e) => setCustomScale(Number(e.target.value))}
                  className="mt-1.5 w-full accent-primary"
                />
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Image Quality ({Math.round(customQuality * 100)}%)
                <input
                  type="range"
                  min={0.25}
                  max={0.95}
                  step={0.05}
                  value={customQuality}
                  onChange={(e) => setCustomQuality(Number(e.target.value))}
                  className="mt-1.5 w-full accent-primary"
                />
              </label>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={stripMeta}
              onChange={(e) => setStripMeta(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Strip hidden document metadata to save extra bytes
          </label>

          <ActionButton disabled={busy} onClick={run}>
            {busy ? "Compressing…" : "Compress PDF"}
          </ActionButton>
        </div>
      )}

      {progress !== null && <ProgressBar value={progress} label="Optimizing pages…" />}

      {result && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 rounded-3xl border bg-card p-4 text-center shadow-soft">
            <div>
              <p className="text-xs text-muted-foreground">Original</p>
              <p className="mt-0.5 font-display text-base font-bold">
                {fmtSize(result.res.originalSize)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Compressed</p>
              <p className="mt-0.5 font-display text-base font-bold text-primary">
                {fmtSize(result.res.compressedSize)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Result</p>
              <p className="mt-0.5 font-display text-base font-bold text-success">
                {result.res.savedPercent > 0
                  ? `${result.res.savedPercent}% smaller`
                  : "Already compact"}
              </p>
            </div>
          </div>
          {result.res.savedPercent <= 0 && (
            <p className="rounded-2xl border bg-muted p-3 text-xs text-muted-foreground">
              Note: This PDF was already pure vector text or highly compressed, so rasterizing did
              not reduce size further. Try Extreme mode if you still want a flat image-based PDF.
            </p>
          )}
          <ResultCard
            fileName={result.name}
            bytes={result.res.bytes}
            subtitle={`${result.res.pages} pages · ${(result.res.tookMs / 1000).toFixed(1)}s`}
          />
        </div>
      )}
      <Msg {...msg} />
    </ToolShell>
  );
}
