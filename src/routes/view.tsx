import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ZoomIn,
  ZoomOut,
  Search,
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { ToolShell, DropZone, Msg, ProgressBar } from "@/components/tool-shell";
import { getFile, storedFileToFile } from "@/lib/file-store";
import {
  extractPdfText,
  openPdfDocument,
  renderSinglePage,
  type RenderedPage,
} from "@/lib/pdf-render";
import { fmtSize } from "@/lib/pdf-tools";

export const Route = createFileRoute("/view")({
  validateSearch: (s: Record<string, unknown>) => ({
    id: typeof s["id"] === "string" ? s["id"] : "",
  }),
  head: () => ({
    meta: [
      { title: "PDF Viewer — INDUS PDF" },
      {
        name: "description",
        content: "Fast on-device PDF viewer with zoom, thumbnails, page jump, and text search.",
      },
    ],
  }),
  component: ViewerPage,
});

function ViewerPage() {
  const { id } = Route.useSearch();
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [texts, setTexts] = useState<string[]>([]);
  const [current, setCurrent] = useState(1);
  const [zoom, setZoom] = useState(1.2);
  const [viewMode, setViewMode] = useState<"continuous" | "single">("continuous");
  const [searchQ, setSearchQ] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [fullscreen, setFullscreen] = useState(false);

  const loadFile = async (f: File) => {
    setError("");
    setFile(f);
    setPages([]);
    setTexts([]);
    setCurrent(1);
    setProgress(5);
    try {
      const proxy = await openPdfDocument(f);
      const total = proxy.numPages;
      const rendered: RenderedPage[] = [];
      for (let i = 1; i <= total; i++) {
        rendered.push(await renderSinglePage(proxy, i, zoom, "image/png"));
        setProgress(Math.round((i / total) * 85));
      }
      await proxy.cleanup();
      setPages(rendered);
      const extracted = await extractPdfText(f);
      setTexts(extracted.map((p) => p.text));
      setProgress(null);
    } catch (e) {
      setProgress(null);
      setError(e instanceof Error ? e.message : "Could not open this PDF");
    }
  };

  useEffect(() => {
    if (!id) return;
    void getFile(id).then((sf) => {
      if (sf) void loadFile(storedFileToFile(sf));
      else setError("Saved document could not be found in your library.");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const rerenderZoom = async (nextZoom: number) => {
    if (!file) return;
    setZoom(nextZoom);
    setProgress(10);
    try {
      const proxy = await openPdfDocument(file);
      const rendered: RenderedPage[] = [];
      for (let i = 1; i <= proxy.numPages; i++) {
        rendered.push(await renderSinglePage(proxy, i, nextZoom, "image/png"));
        setProgress(Math.round((i / proxy.numPages) * 100));
      }
      await proxy.cleanup();
      setPages(rendered);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Zoom failed");
    }
    setProgress(null);
  };

  const matchedPages = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return new Set<number>();
    const set = new Set<number>();
    texts.forEach((t, idx) => {
      if (t.toLowerCase().includes(q)) set.add(idx + 1);
    });
    return set;
  }, [searchQ, texts]);

  const downloadCurrent = () => {
    if (!file) return;
    const u = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = u;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
  };

  const visiblePages =
    viewMode === "single" ? pages.filter((p) => p.pageNumber === current) : pages;

  return (
    <ToolShell
      title="PDF Viewer"
      subtitle="Read, zoom, inspect thumbnails, and search text privately on your device."
    >
      {!file && (
        <DropZone
          accept="application/pdf"
          libraryKind="PDF"
          onFiles={(f) => f[0] && void loadFile(f[0])}
          label="Select a PDF to view"
        />
      )}

      {progress !== null && <ProgressBar value={progress} label="Rendering PDF pages…" />}
      <Msg error={error} />

      {file && pages.length > 0 && (
        <div
          className={
            fullscreen
              ? "fixed inset-0 z-50 flex flex-col bg-background p-4 overflow-y-auto"
              : "space-y-4"
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card p-3 shadow-soft">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                {pages.length} pages · {fmtSize(file.size)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setViewMode((m) => (m === "continuous" ? "single" : "continuous"))}
                className="rounded-xl border px-3 py-1.5 text-xs font-medium hover:bg-muted"
              >
                {viewMode === "continuous" ? "Continuous" : "Single Page"}
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => void rerenderZoom(Math.max(0.6, +(zoom - 0.3).toFixed(1)))}
                className="rounded-xl border p-2 hover:bg-muted"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="px-1 text-xs font-semibold">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => void rerenderZoom(Math.min(2.7, +(zoom + 0.3).toFixed(1)))}
                className="rounded-xl border p-2 hover:bg-muted"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={downloadCurrent}
                className="inline-flex items-center gap-1 rounded-xl bg-brand px-3 py-1.5 text-xs font-semibold text-primary-foreground"
              >
                <Download className="h-3.5 w-3.5" /> Save
              </button>
              <button
                type="button"
                aria-label="Toggle fullscreen"
                onClick={() => setFullscreen((s) => !s)}
                className="rounded-xl border p-2 hover:bg-muted"
              >
                {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-3">
            <div className="flex flex-1 items-center gap-2 rounded-xl border bg-background px-3 py-1.5">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search text inside PDF..."
                className="w-full bg-transparent text-xs outline-hidden"
              />
              {searchQ.trim() && (
                <span className="shrink-0 text-[11px] font-semibold text-primary">
                  {matchedPages.size} page{matchedPages.size === 1 ? "" : "s"}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={current <= 1}
                onClick={() => setCurrent((p) => Math.max(1, p - 1))}
                className="rounded-lg border p-1.5 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 text-xs font-medium">
                Page {current} / {pages.length}
              </span>
              <button
                type="button"
                disabled={current >= pages.length}
                onClick={() => setCurrent((p) => Math.min(pages.length, p + 1))}
                className="rounded-lg border p-1.5 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto rounded-2xl border bg-card p-2.5">
            {pages.map((p) => {
              const hit = matchedPages.has(p.pageNumber);
              return (
                <button
                  key={p.pageNumber}
                  type="button"
                  onClick={() => setCurrent(p.pageNumber)}
                  className={`relative shrink-0 overflow-hidden rounded-xl border-2 p-0.5 transition ${
                    current === p.pageNumber
                      ? "border-primary"
                      : hit
                        ? "border-amber-400"
                        : "border-transparent"
                  }`}
                >
                  <img
                    src={p.dataUrl}
                    alt={`Thumb ${p.pageNumber}`}
                    className="h-20 w-14 object-contain bg-white"
                  />
                  <span className="block text-center text-[10px] font-semibold">
                    {p.pageNumber}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-4">
            {visiblePages.map((p) => (
              <div
                key={p.pageNumber}
                className={`overflow-hidden rounded-2xl border bg-white shadow-soft ${
                  matchedPages.has(p.pageNumber) ? "ring-2 ring-amber-400" : ""
                }`}
              >
                <img
                  src={p.dataUrl}
                  alt={`Page ${p.pageNumber}`}
                  className="mx-auto block max-w-full"
                />
                <div className="border-t bg-card px-4 py-1.5 text-center text-xs text-muted-foreground">
                  Page {p.pageNumber} of {pages.length}
                </div>
              </div>
            ))}
          </div>

          {!fullscreen && (
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setPages([]);
                }}
                className="rounded-xl border px-4 py-2 text-xs font-medium hover:bg-muted"
              >
                Open another PDF
              </button>
              <Link
                to="/sign"
                className="rounded-xl border px-4 py-2 text-xs font-medium hover:bg-muted"
              >
                Sign PDF
              </Link>
              <Link
                to="/compress"
                className="rounded-xl border px-4 py-2 text-xs font-medium hover:bg-muted"
              >
                Compress PDF
              </Link>
            </div>
          )}
        </div>
      )}
    </ToolShell>
  );
}
