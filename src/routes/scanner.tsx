import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Camera, VideoOff, Sparkles, RotateCw, Trash2, FileCheck2, ImageDown } from "lucide-react";
import { ToolShell, DropZone, ActionButton, Msg, ResultCard } from "@/components/tool-shell";
import {
  imagesToPdfAdvanced,
  processImageToJpeg,
  download,
  type ImageFilter,
} from "@/lib/pdf-tools";

export const Route = createFileRoute("/scanner")({
  head: () => ({
    meta: [
      { title: "Document Scanner — INDUS PDF" },
      {
        name: "description",
        content:
          "Scan receipts, notes, IDs, and documents with live camera or photos, apply B&W and magic enhancement, and export PDF or JPG.",
      },
    ],
  }),
  component: ScannerPage,
});

interface ScanPage {
  id: string;
  file: File;
  url: string;
  filter: ImageFilter;
  rotation: 0 | 90 | 180 | 270;
  brightness: number;
  contrast: number;
}

function ScannerPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanUrlsRef = useRef<string[]>([]);
  const [cameraOn, setCameraOn] = useState(false);
  const [camError, setCamError] = useState("");
  const [scans, setScans] = useState<ScanPage[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [docName, setDocName] = useState(`indus-scan-${new Date().toISOString().slice(0, 10)}`);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string }>({});
  const [output, setOutput] = useState<{ bytes: Uint8Array; name: string; pages: number } | null>(
    null,
  );

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  };

  useEffect(() => {
    const urls = scanUrlsRef.current;
    return () => {
      stopCamera();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const startCamera = async () => {
    setCamError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera API is not supported in this browser. Use Upload Photo below.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 50);
    } catch (e) {
      setCamError(
        e instanceof Error
          ? `${e.message} (Camera access stays 100% on-device. You can also upload or capture photos below.)`
          : "Camera permission denied.",
      );
    }
  };

  const addFileAsScan = (f: File) => {
    const url = URL.createObjectURL(f);
    scanUrlsRef.current.push(url);
    const item: ScanPage = {
      id: crypto.randomUUID(),
      file: f,
      url,
      filter: "enhance",
      rotation: 0,
      brightness: 5,
      contrast: 15,
    };
    setScans((prev) => [...prev, item]);
    setActiveId(item.id);
    setOutput(null);
  };

  const snapPhoto = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(v, 0, 0);
    const blob: Blob = await new Promise((res, rej) =>
      c.toBlob((b) => (b ? res(b) : rej(new Error("Capture failed"))), "image/jpeg", 0.94),
    );
    c.width = 0;
    c.height = 0;
    const file = new File([blob], `scan-${scans.length + 1}.jpg`, { type: "image/jpeg" });
    addFileAsScan(file);
  };

  const active = scans.find((s) => s.id === activeId) ?? scans[0] ?? null;

  const updateScan = (id: string, patch: Partial<ScanPage>) => {
    setScans((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const removeScan = (id: string) => {
    setScans((prev) => {
      const target = prev.find((s) => s.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((s) => s.id !== id);
    });
  };

  const exportPdf = async () => {
    if (scans.length === 0) return;
    setBusy(true);
    setMsg({});
    setOutput(null);
    try {
      const bytes = await imagesToPdfAdvanced(
        scans.map((s) => ({
          file: s.file,
          edits: {
            filter: s.filter,
            rotation: s.rotation,
            brightness: s.brightness,
            contrast: s.contrast,
          },
        })),
        { size: "A4", landscape: false, margin: 16, quality: 0.88, title: docName },
      );
      const outName = `${docName.trim() || "indus-scan"}.pdf`;
      download(bytes, outName, { source: "scanned" });
      setOutput({ bytes, name: outName, pages: scans.length });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Scan export failed" });
    }
    setBusy(false);
  };

  const exportActiveJpg = async () => {
    if (!active) return;
    setBusy(true);
    try {
      const res = await processImageToJpeg(active.file, 0.92, {
        filter: active.filter,
        rotation: active.rotation,
        brightness: active.brightness,
        contrast: active.contrast,
      });
      const outName = `${docName.trim() || "indus-scan"}.jpg`;
      download(res.bytes, outName, { source: "scanned", mimeType: "image/jpeg" });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "JPG export failed" });
    }
    setBusy(false);
  };

  return (
    <ToolShell
      title="Document Scanner"
      subtitle="Scan physical documents, receipts, notes, or IDs with your camera and enhance them on-device."
    >
      <div className="rounded-3xl border bg-card p-5 shadow-soft space-y-4">
        {!cameraOn ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border bg-muted/40 p-6 text-center">
            <Camera className="h-10 w-10 text-primary" />
            <div>
              <p className="font-semibold">Live Camera Scanner</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Camera video is processed locally in memory and never uploaded anywhere.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2.5">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-brand px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow">
                <Camera className="h-4 w-4" /> Take Photo (Phone Camera)
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => {
                    const picked = Array.from(e.target.files ?? []);
                    picked.forEach(addFileAsScan);
                    e.target.value = "";
                  }}
                />
              </label>
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-2 rounded-2xl border bg-background px-5 py-2.5 text-sm font-semibold hover:bg-muted"
              >
                <Camera className="h-4 w-4" /> Live Preview
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-2xl bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                className="max-h-[420px] w-full object-contain"
              />
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={snapPhoto}
                className="inline-flex items-center gap-2 rounded-2xl bg-brand px-6 py-3 text-sm font-semibold text-primary-foreground shadow-glow"
              >
                <Camera className="h-4 w-4" /> Capture Page ({scans.length + 1})
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-2 rounded-2xl border bg-background px-4 py-3 text-sm font-medium hover:bg-muted"
              >
                <VideoOff className="h-4 w-4" /> Close Camera
              </button>
            </div>
          </div>
        )}
        {camError && <Msg error={camError} />}
      </div>

      <DropZone
        accept="image/*"
        multiple
        libraryKind="IMG"
        onFiles={(files) => files.filter((f) => f.type.startsWith("image/")).forEach(addFileAsScan)}
        label="Or import photos / camera roll to scan"
      />

      {scans.length > 0 && (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {scans.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveId(s.id)}
                className={`relative shrink-0 overflow-hidden rounded-2xl border-2 p-1 transition ${
                  active?.id === s.id ? "border-primary" : "border-border"
                }`}
              >
                <img
                  src={s.url}
                  alt={`Scan ${idx + 1}`}
                  className="h-24 w-18 object-cover rounded-xl"
                />
                <span className="mt-1 block text-center text-[11px] font-bold">Page {idx + 1}</span>
              </button>
            ))}
          </div>

          {active && (
            <div className="rounded-3xl border bg-card p-5 shadow-soft space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold">Enhance Selected Scan</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateScan(active.id, {
                        rotation: ((active.rotation + 90) % 360) as 0 | 90 | 180 | 270,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                  >
                    <RotateCw className="h-3.5 w-3.5" /> Rotate
                  </button>
                  <button
                    type="button"
                    onClick={() => removeScan(active.id)}
                    className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium text-destructive hover:bg-muted"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border bg-muted/30 p-3 flex justify-center">
                <img
                  src={active.url}
                  alt="Active scan preview"
                  style={{
                    transform: `rotate(${active.rotation}deg)`,
                    filter: [
                      `brightness(${100 + active.brightness}%)`,
                      `contrast(${100 + active.contrast}%)`,
                      active.filter === "grayscale" ? "grayscale(100%)" : "",
                      active.filter === "bw" ? "grayscale(100%) contrast(190%)" : "",
                      active.filter === "enhance" ? "contrast(125%) saturate(112%)" : "",
                    ]
                      .filter(Boolean)
                      .join(" "),
                  }}
                  className="max-h-72 object-contain transition"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "none", label: "Original" },
                    { id: "enhance", label: "Magic Color" },
                    { id: "grayscale", label: "Grayscale" },
                    { id: "bw", label: "B&W Crisp" },
                  ] as Array<{ id: ImageFilter; label: string }>
                ).map((flt) => (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => updateScan(active.id, { filter: flt.id })}
                    className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                      active.filter === flt.id ? "bg-brand text-primary-foreground" : "bg-muted"
                    }`}
                  >
                    {flt.id === "enhance" && <Sparkles className="h-3 w-3" />}
                    {flt.label}
                  </button>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium text-muted-foreground">
                  Brightness ({active.brightness}%)
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={active.brightness}
                    onChange={(e) => updateScan(active.id, { brightness: Number(e.target.value) })}
                    className="mt-1 w-full accent-primary"
                  />
                </label>
                <label className="text-xs font-medium text-muted-foreground">
                  Contrast ({active.contrast}%)
                  <input
                    type="range"
                    min={-40}
                    max={50}
                    value={active.contrast}
                    onChange={(e) => updateScan(active.id, { contrast: Number(e.target.value) })}
                    className="mt-1 w-full accent-primary"
                  />
                </label>
              </div>
            </div>
          )}

          <div className="rounded-3xl border bg-card p-5 shadow-soft space-y-4">
            <label className="block text-xs font-medium text-muted-foreground">
              Document Name
              <input
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
              />
            </label>
            <div className="flex flex-wrap gap-3">
              <ActionButton disabled={busy} onClick={exportPdf}>
                <span className="inline-flex items-center gap-2">
                  <FileCheck2 className="h-4 w-4" />
                  {busy
                    ? "Generating…"
                    : `Export PDF (${scans.length} page${scans.length > 1 ? "s" : ""})`}
                </span>
              </ActionButton>
              <button
                type="button"
                disabled={busy || !active}
                onClick={exportActiveJpg}
                className="inline-flex items-center gap-2 rounded-2xl border bg-background px-5 py-3.5 text-sm font-semibold hover:bg-muted disabled:opacity-50"
              >
                <ImageDown className="h-4 w-4" /> Export Page as JPG
              </button>
            </div>
          </div>
        </>
      )}

      {output && (
        <ResultCard
          fileName={output.name}
          bytes={output.bytes}
          subtitle={`${output.pages} scanned page(s)`}
        />
      )}
      <Msg {...msg} />
    </ToolShell>
  );
}
