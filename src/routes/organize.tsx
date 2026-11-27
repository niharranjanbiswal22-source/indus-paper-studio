import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, ArrowRight, CopyPlus, FilePlus2, RotateCw, Trash2 } from "lucide-react";
import {
  ToolShell,
  DropZone,
  ActionButton,
  Msg,
  ProgressBar,
  ResultCard,
} from "@/components/tool-shell";
import { renderPdfPages } from "@/lib/pdf-render";
import { organizePdfPages, download, type PageOp } from "@/lib/pdf-tools";

export const Route = createFileRoute("/organize")({
  head: () => ({
    meta: [
      { title: "Page Organizer — INDUS PDF" },
      {
        name: "description",
        content:
          "Reorder, rotate individual pages, duplicate, remove, and insert blank pages visually.",
      },
    ],
  }),
  component: OrganizePage,
});

interface PageTile {
  uid: string;
  op: PageOp;
  thumb?: string;
  label: string;
}

function OrganizePage() {
  const [file, setFile] = useState<File | null>(null);
  const [tiles, setTiles] = useState<PageTile[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string }>({});
  const [output, setOutput] = useState<{ bytes: Uint8Array; name: string } | null>(null);

  const pick = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setTiles([]);
    setOutput(null);
    setMsg({});
    setProgress(5);
    try {
      const rendered = await renderPdfPages(f, {
        scale: 0.7,
        format: "image/jpeg",
        quality: 0.75,
        onProgress: (done, total) => setProgress(Math.round((done / total) * 100)),
      });
      setTiles(
        rendered.map((r) => ({
          uid: crypto.randomUUID(),
          op: { kind: "page", pageIndex: r.pageNumber - 1, rotate: 0 },
          thumb: r.dataUrl,
          label: `Page ${r.pageNumber}`,
        })),
      );
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Could not load PDF pages" });
    }
    setProgress(null);
  };

  const move = (idx: number, delta: number) => {
    setTiles((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      if (item) next.splice(idx + delta, 0, item);
      return next;
    });
  };

  const rotateOne = (uid: string) => {
    setTiles((prev) =>
      prev.map((t) =>
        t.uid === uid && t.op.kind === "page"
          ? { ...t, op: { ...t.op, rotate: (t.op.rotate + 90) % 360 } }
          : t,
      ),
    );
  };

  const duplicateOne = (idx: number) => {
    setTiles((prev) => {
      const src = prev[idx];
      if (!src) return prev;
      const copy: PageTile = { ...src, uid: crypto.randomUUID(), op: { ...src.op } };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const insertBlank = (idx: number) => {
    setTiles((prev) => {
      const next = [...prev];
      next.splice(idx + 1, 0, {
        uid: crypto.randomUUID(),
        op: { kind: "blank" },
        label: "Blank Page",
      });
      return next;
    });
  };

  const removeOne = (uid: string) => {
    setTiles((prev) => prev.filter((t) => t.uid !== uid));
  };

  const run = async () => {
    if (!file || tiles.length === 0) return;
    setBusy(true);
    setMsg({});
    setOutput(null);
    try {
      const bytes = await organizePdfPages(
        file,
        tiles.map((t) => t.op),
      );
      const name = `${file.name.replace(/\.pdf$/i, "")}-organized.pdf`;
      download(bytes, name);
      setOutput({ bytes, name });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Failed to save organized PDF" });
    }
    setBusy(false);
  };

  return (
    <ToolShell
      title="Page Organizer"
      subtitle="Reorder, rotate individual pages, duplicate, delete, or insert blank pages visually."
    >
      <DropZone
        accept="application/pdf"
        libraryKind="PDF"
        onFiles={pick}
        label={file ? `${file.name} — pick another PDF` : "Select a PDF to organize"}
      />

      {progress !== null && <ProgressBar value={progress} label="Generating page thumbnails…" />}

      {tiles.length > 0 && (
        <>
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">{tiles.length} pages in output</p>
            <button
              type="button"
              onClick={() => insertBlank(tiles.length - 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border bg-card px-3 py-1.5 text-xs font-semibold text-primary hover:bg-muted"
            >
              <FilePlus2 className="h-3.5 w-3.5" /> Add Blank Page at End
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tiles.map((t, idx) => {
              const rot = t.op.kind === "page" ? t.op.rotate : 0;
              return (
                <div
                  key={t.uid}
                  className="flex flex-col rounded-2xl border bg-card p-2.5 shadow-soft"
                >
                  <div className="aspect-[3/4] overflow-hidden rounded-xl border bg-white flex items-center justify-center">
                    {t.thumb ? (
                      <img
                        src={t.thumb}
                        alt={t.label}
                        style={{ transform: `rotate(${rot}deg)` }}
                        className="max-h-full max-w-full object-contain transition"
                      />
                    ) : (
                      <span className="text-xs font-medium text-slate-400">Blank Page</span>
                    )}
                  </div>
                  <p className="mt-2 text-center text-xs font-semibold">
                    #{idx + 1} · {t.label}
                  </p>
                  <div className="mt-2 grid grid-cols-5 gap-1">
                    <button
                      type="button"
                      title="Move earlier"
                      disabled={idx === 0}
                      onClick={() => move(idx, -1)}
                      className="grid place-items-center rounded-lg border py-1.5 hover:bg-muted disabled:opacity-30"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Move later"
                      disabled={idx === tiles.length - 1}
                      onClick={() => move(idx, 1)}
                      className="grid place-items-center rounded-lg border py-1.5 hover:bg-muted disabled:opacity-30"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Rotate 90°"
                      disabled={t.op.kind === "blank"}
                      onClick={() => rotateOne(t.uid)}
                      className="grid place-items-center rounded-lg border py-1.5 hover:bg-muted disabled:opacity-30"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Duplicate page"
                      onClick={() => duplicateOne(idx)}
                      className="grid place-items-center rounded-lg border py-1.5 hover:bg-muted"
                    >
                      <CopyPlus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete page"
                      disabled={tiles.length <= 1}
                      onClick={() => removeOne(t.uid)}
                      className="grid place-items-center rounded-lg border py-1.5 text-destructive hover:bg-muted disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <ActionButton disabled={busy} onClick={run}>
            {busy ? "Building PDF…" : `Save Organized PDF (${tiles.length} pages)`}
          </ActionButton>
        </>
      )}

      {output && (
        <ResultCard
          fileName={output.name}
          bytes={output.bytes}
          subtitle={`${tiles.length} pages`}
        />
      )}
      <Msg {...msg} />
    </ToolShell>
  );
}
