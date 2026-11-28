import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { PenTool, Type, Upload, Eraser, Trash2, Check } from "lucide-react";
import {
  ToolShell,
  DropZone,
  ActionButton,
  Msg,
  ProgressBar,
  ResultCard,
} from "@/components/tool-shell";
import { renderPdfPages, type RenderedPage } from "@/lib/pdf-render";
import { signPdf, download } from "@/lib/pdf-tools";
import { toast } from "sonner";

export const Route = createFileRoute("/sign")({
  head: () => ({
    meta: [
      { title: "Sign PDF — INDUS PDF" },
      {
        name: "description",
        content:
          "Draw, type, or upload your e-signature, save reusable signatures, and place them onto any PDF page.",
      },
    ],
  }),
  component: SignPage,
});

const SAVED_SIGS_KEY = "indus-pdf-saved-sigs-v1";

function loadSavedSigs(): string[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(SAVED_SIGS_KEY) || "[]") as string[];
  } catch {
    return [];
  }
}

function SignPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [activePage, setActivePage] = useState(1);
  const [sigMode, setSigMode] = useState<"draw" | "type" | "upload">("draw");
  const [inkColor, setInkColor] = useState("#172033");
  const [typedName, setTypedName] = useState("Nihar Ranjan Biswal");
  const [typedFont, setTypedFont] = useState<"cursive" | "serif" | "sans-serif">("cursive");
  const [sigDataUrl, setSigDataUrl] = useState<string>("");
  const [savedSigs, setSavedSigs] = useState<string[]>([]);
  const [xPct, setXPct] = useState(0.55);
  const [yPct, setYPct] = useState(0.75);
  const [wPct, setWPct] = useState(0.28);
  const [includeStamp, setIncludeStamp] = useState(true);
  const [signerLabel, setSignerLabel] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string }>({});
  const [output, setOutput] = useState<{ bytes: Uint8Array; name: string } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    setSavedSigs(loadSavedSigs());
  }, []);

  const pickPdf = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setPages([]);
    setOutput(null);
    setMsg({});
    setProgress(10);
    try {
      const rendered = await renderPdfPages(f, {
        scale: 1.15,
        format: "image/jpeg",
        quality: 0.86,
        onProgress: (d, t) => setProgress(Math.round((d / t) * 100)),
      });
      setPages(rendered);
      setActivePage(1);
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Could not load PDF" });
    }
    setProgress(null);
  };

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const p = getPos(e);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const p = getPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const onPointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (canvasRef.current) {
      setSigDataUrl(canvasRef.current.toDataURL("image/png"));
    }
  };

  const clearCanvas = () => {
    const c = canvasRef.current;
    if (!c) return;
    c.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    setSigDataUrl("");
  };

  const buildTypedSignaturePng = () => {
    if (!typedName.trim()) return;
    const c = document.createElement("canvas");
    c.width = 600;
    c.height = 180;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = inkColor;
    ctx.font = `italic 58px ${typedFont}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(typedName.trim(), c.width / 2, c.height / 2);
    setSigDataUrl(c.toDataURL("image/png"));
  };

  const uploadSigImage = async (f: File | undefined) => {
    if (!f) return;
    const bmp = await createImageBitmap(f);
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    setSigDataUrl(c.toDataURL("image/png"));
  };

  const saveReusableSig = () => {
    if (!sigDataUrl) return;
    const next = [sigDataUrl, ...savedSigs.filter((s) => s !== sigDataUrl)].slice(0, 6);
    setSavedSigs(next);
    window.localStorage.setItem(SAVED_SIGS_KEY, JSON.stringify(next));
    toast.success("Signature saved for future use");
  };

  const removeSavedSig = (url: string) => {
    const next = savedSigs.filter((s) => s !== url);
    setSavedSigs(next);
    window.localStorage.setItem(SAVED_SIGS_KEY, JSON.stringify(next));
  };

  const currentPageObj = pages.find((p) => p.pageNumber === activePage);

  const handlePageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) / rect.width;
    const clickY = (e.clientY - rect.top) / rect.height;
    setXPct(Math.max(0, Math.min(1 - wPct, clickX - wPct / 2)));
    setYPct(Math.max(0, Math.min(0.92, clickY - 0.04)));
  };

  const applySignature = async () => {
    if (!file || !sigDataUrl) {
      setMsg({ error: "Create or select a signature first." });
      return;
    }
    setBusy(true);
    setMsg({});
    setOutput(null);
    try {
      const pngBytes = new Uint8Array(await (await fetch(sigDataUrl)).arrayBuffer());
      const caption = includeStamp
        ? `${signerLabel.trim() ? `${signerLabel.trim()} · ` : ""}Signed ${new Date().toLocaleDateString()}`
        : undefined;

      const bytes = await signPdf(file, [
        {
          pageIndex: activePage - 1,
          imagePngBytes: pngBytes,
          xPct,
          yPct,
          wPct,
          ...(caption ? { caption } : {}),
        },
      ]);
      const name = `${file.name.replace(/\.pdf$/i, "")}-signed.pdf`;
      download(bytes, name);
      setOutput({ bytes, name });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Failed to sign PDF" });
    }
    setBusy(false);
  };

  return (
    <ToolShell
      title="Sign PDF"
      subtitle="Draw, type, or upload a signature, save it for reuse, and place it precisely on any page."
    >
      <DropZone
        accept="application/pdf"
        libraryKind="PDF"
        onFiles={pickPdf}
        label={file ? `${file.name} — pick another PDF` : "Select a PDF to sign"}
      />

      {progress !== null && <ProgressBar value={progress} label="Loading PDF pages…" />}

      <section className="rounded-3xl border bg-card p-5 shadow-soft space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold">1. Create or Pick Signature</h2>
          <div className="flex gap-1.5">
            {(
              [
                { id: "draw", label: "Draw", icon: PenTool },
                { id: "type", label: "Type", icon: Type },
                { id: "upload", label: "Upload", icon: Upload },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSigMode(m.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  sigMode === m.id ? "bg-brand text-primary-foreground" : "bg-muted"
                }`}
              >
                <m.icon className="h-3.5 w-3.5" /> {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-medium">
          <span className="text-muted-foreground">Ink Color:</span>
          {["#172033", "#1d4ed8", "#1e3a8a", "#0f766e"].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setInkColor(c)}
              style={{ backgroundColor: c }}
              className={`h-6 w-6 rounded-full border-2 ${inkColor === c ? "border-primary scale-110" : "border-white"}`}
              aria-label={`Ink ${c}`}
            />
          ))}
        </div>

        {sigMode === "draw" && (
          <div className="space-y-2">
            <canvas
              ref={canvasRef}
              width={640}
              height={200}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              className="h-40 w-full touch-none rounded-2xl border bg-white cursor-crosshair"
            />
            <div className="flex flex-wrap justify-between gap-2">
              <button
                type="button"
                onClick={clearCanvas}
                className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium hover:bg-muted"
              >
                <Eraser className="h-3.5 w-3.5" /> Clear Pad
              </button>
              {sigDataUrl && (
                <button
                  type="button"
                  onClick={saveReusableSig}
                  className="inline-flex items-center gap-1 rounded-xl bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground"
                >
                  <Check className="h-3.5 w-3.5" /> Save Signature
                </button>
              )}
            </div>
          </div>
        )}

        {sigMode === "type" && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                placeholder="Type your signature name"
                className="rounded-xl border bg-background px-3 py-2 text-sm"
              />
              <select
                value={typedFont}
                onChange={(e) => setTypedFont(e.target.value as typeof typedFont)}
                className="rounded-xl border bg-background px-3 py-2 text-sm"
              >
                <option value="cursive">Handwritten Cursive</option>
                <option value="serif">Formal Serif</option>
                <option value="sans-serif">Clean Sans</option>
              </select>
            </div>
            <button
              type="button"
              onClick={buildTypedSignaturePng}
              className="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-primary-foreground"
            >
              Generate Signature Image
            </button>
          </div>
        )}

        {sigMode === "upload" && (
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-xs font-semibold text-primary hover:bg-accent/40">
            <Upload className="h-4 w-4" /> Select PNG/JPG signature image (transparent PNG
            recommended)
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => void uploadSigImage(e.target.files?.[0])}
            />
          </label>
        )}

        {sigDataUrl && (
          <div className="flex items-center justify-between rounded-2xl border bg-white p-3">
            <img src={sigDataUrl} alt="Active signature preview" className="h-14 object-contain" />
            <span className="text-xs font-medium text-emerald-600">Active Signature Ready</span>
          </div>
        )}

        {savedSigs.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold text-muted-foreground">
              Saved Reusable Signatures
            </p>
            <div className="flex flex-wrap gap-2">
              {savedSigs.map((s, idx) => (
                <div
                  key={idx}
                  className={`flex items-center gap-2 rounded-xl border bg-white p-1.5 ${
                    sigDataUrl === s ? "ring-2 ring-primary" : ""
                  }`}
                >
                  <button type="button" onClick={() => setSigDataUrl(s)}>
                    <img src={s} alt={`Saved ${idx + 1}`} className="h-10 w-24 object-contain" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSavedSig(s)}
                    className="rounded p-1 text-destructive hover:bg-slate-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {currentPageObj && (
        <section className="rounded-3xl border bg-card p-5 shadow-soft space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold">2. Tap Page to Position Signature</h2>
            <div className="flex items-center gap-2 text-xs">
              <span>Page:</span>
              <select
                value={activePage}
                onChange={(e) => setActivePage(Number(e.target.value))}
                className="rounded-xl border bg-background px-2.5 py-1 font-semibold"
              >
                {pages.map((p) => (
                  <option key={p.pageNumber} value={p.pageNumber}>
                    {p.pageNumber} of {pages.length}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            onClick={handlePageClick}
            className="relative mx-auto max-w-md cursor-crosshair overflow-hidden rounded-2xl border bg-white shadow-soft"
          >
            <img
              src={currentPageObj.dataUrl}
              alt={`Page ${activePage}`}
              className="block w-full select-none"
            />
            {sigDataUrl && (
              <div
                style={{
                  left: `${xPct * 100}%`,
                  top: `${yPct * 100}%`,
                  width: `${wPct * 100}%`,
                }}
                className="pointer-events-none absolute rounded border border-dashed border-primary bg-primary/5 p-1"
              >
                <img src={sigDataUrl} alt="Placement preview" className="w-full object-contain" />
                {includeStamp && (
                  <p className="truncate text-[9px] font-medium text-slate-700">
                    {signerLabel.trim() ? `${signerLabel.trim()} · ` : ""}
                    {new Date().toLocaleDateString()}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-medium text-muted-foreground">
              Signature Width ({Math.round(wPct * 100)}% of page)
              <input
                type="range"
                min={0.12}
                max={0.55}
                step={0.02}
                value={wPct}
                onChange={(e) => setWPct(Number(e.target.value))}
                className="mt-1.5 w-full accent-primary"
              />
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              Signer Name Stamp (optional)
              <input
                value={signerLabel}
                onChange={(e) => setSignerLabel(e.target.value)}
                placeholder="e.g. Nihar Ranjan Biswal"
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={includeStamp}
              onChange={(e) => setIncludeStamp(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Include date stamp beneath signature
          </label>

          <ActionButton disabled={busy || !sigDataUrl} onClick={applySignature}>
            {busy ? "Signing PDF…" : "Sign & Download PDF"}
          </ActionButton>
        </section>
      )}

      {output && (
        <ResultCard
          fileName={output.name}
          bytes={output.bytes}
          subtitle={`Signed on page ${activePage}`}
        />
      )}
      <Msg {...msg} />
    </ToolShell>
  );
}
