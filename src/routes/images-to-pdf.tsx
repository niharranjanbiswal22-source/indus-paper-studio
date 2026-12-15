import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  RotateCw,
  FlipHorizontal2,
  Sparkles,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  X,
} from "lucide-react";
import { ToolShell, DropZone, ActionButton, Msg, ResultCard } from "@/components/tool-shell";
import {
  imagesToPdfAdvanced,
  download,
  fmtSize,
  PAGE_SIZES,
  type PageSize,
  type ImageEditOptions,
  type ImageFilter,
  type FitMode,
} from "@/lib/pdf-tools";
import { useSettings } from "@/lib/settings-store";

export const Route = createFileRoute("/images-to-pdf")({
  head: () => ({
    meta: [
      { title: "Images to PDF — INDUS PDF" },
      {
        name: "description",
        content:
          "Convert, crop, filter, and arrange JPG, PNG, and WEBP images into a PDF privately on your device.",
      },
    ],
  }),
  component: ImagesToPdfPage,
});

const sel = "mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm";

interface ItemState {
  id: string;
  file: File;
  url: string;
  edits: Required<ImageEditOptions>;
}

function ImagesToPdfPage() {
  const { settings } = useSettings();
  const [items, setItems] = useState<ItemState[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [size, setSize] = useState<PageSize>(settings.defaultPageSize);
  const [landscape, setLandscape] = useState(false);
  const [margin, setMargin] = useState(settings.defaultMargin);
  const [quality, setQuality] = useState(settings.defaultQuality);
  const [perPage, setPerPage] = useState<1 | 2 | 4>(1);
  const [fitMode, setFitMode] = useState<FitMode>("fit");
  const [background, setBackground] = useState("#ffffff");
  const [name, setName] = useState("indus-images");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const [output, setOutput] = useState<{ bytes: Uint8Array; name: string; pages: number } | null>(
    null,
  );

  const urlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = urlsRef.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const add = (files: File[]) => {
    const imgs = files.filter(
      (x) => x.type.startsWith("image/") || /\.(jpg|jpeg|png|webp|gif)$/i.test(x.name),
    );
    setMsg(imgs.length < files.length ? { error: "Some non-image files were skipped." } : {});
    setOutput(null);
    const added: ItemState[] = imgs.map((file) => {
      const url = URL.createObjectURL(file);
      urlsRef.current.push(url);
      return {
        id: crypto.randomUUID(),
        file,
        url,
        edits: { rotation: 0, flipH: false, brightness: 0, contrast: 0, filter: "none" },
      };
    });
    setItems((prev) => [...prev, ...added]);
    if (!selectedId && added[0]) setSelectedId(added[0].id);
  };

  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null;

  const updateEdit = (id: string, patch: Partial<ImageEditOptions>) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, edits: { ...it.edits, ...patch } } : it)),
    );
  };

  const moveItem = (idx: number, delta: number) => {
    setItems((prev) => {
      const next = [...prev];
      const [removed] = next.splice(idx, 1);
      if (removed) next.splice(idx + delta, 0, removed);
      return next;
    });
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((i) => i.id !== id);
    });
  };

  const run = async () => {
    if (items.length === 0) return;
    setBusy(true);
    setMsg({});
    setOutput(null);
    try {
      const outName = `${name.trim() || "indus-images"}.pdf`;
      const bytes = await imagesToPdfAdvanced(
        items.map((it) => ({ file: it.file, edits: it.edits })),
        {
          size,
          landscape,
          margin,
          quality,
          imagesPerPage: perPage,
          fitMode,
          background,
          title: name.trim(),
        },
      );
      download(bytes, outName, { source: "created" });
      const pages = Math.ceil(items.length / perPage);
      setOutput({ bytes, name: outName, pages });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Could not create the PDF" });
    }
    setBusy(false);
  };

  return (
    <ToolShell
      title="Images to PDF"
      subtitle="Rotate, enhance, filter, reorder, and pack multiple images per page into a custom PDF."
    >
      <DropZone
        accept="image/*"
        multiple
        libraryKind="IMG"
        onFiles={add}
        label={items.length > 0 ? "Add more images" : "Select images (JPG, PNG, WEBP)"}
      />

      {items.length > 0 && (
        <>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {items.map((it, idx) => {
              const active = selected?.id === it.id;
              const filterCss = [
                `brightness(${100 + it.edits.brightness}%)`,
                `contrast(${100 + it.edits.contrast}%)`,
                it.edits.filter === "grayscale" ? "grayscale(100%)" : "",
                it.edits.filter === "bw" ? "grayscale(100%) contrast(180%)" : "",
                it.edits.filter === "enhance" ? "contrast(125%) saturate(112%)" : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <div
                  key={it.id}
                  onClick={() => setSelectedId(it.id)}
                  className={`relative cursor-pointer overflow-hidden rounded-2xl border-2 bg-card p-1.5 shadow-soft transition ${
                    active ? "border-primary ring-2 ring-primary/25" : "border-border"
                  }`}
                >
                  <div className="aspect-[3/4] overflow-hidden rounded-xl bg-muted/40 flex items-center justify-center">
                    <img
                      src={it.url}
                      alt={`Page ${idx + 1}`}
                      loading="lazy"
                      decoding="async"
                      style={{
                        transform: `rotate(${it.edits.rotation}deg) scaleX(${it.edits.flipH ? -1 : 1})`,
                        filter: filterCss,
                      }}
                      className="max-h-full max-w-full object-contain transition"
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between px-0.5 text-[11px]">
                    <span className="font-bold text-muted-foreground">#{idx + 1}</span>
                    <div className="flex gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          moveItem(idx, -1);
                        }}
                        className="rounded p-0.5 hover:bg-muted disabled:opacity-30"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          moveItem(idx, 1);
                        }}
                        className="rounded p-0.5 hover:bg-muted disabled:opacity-30"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeItem(it.id);
                        }}
                        className="rounded p-0.5 text-destructive hover:bg-muted"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {selected && (
            <div className="rounded-3xl border bg-card p-5 shadow-soft space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-bold">
                  <SlidersHorizontal className="h-4 w-4 text-primary" />
                  Edit Image #{items.findIndex((i) => i.id === selected.id) + 1}
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateEdit(selected.id, {
                        rotation: ((selected.edits.rotation + 90) % 360) as 0 | 90 | 180 | 270,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted"
                  >
                    <RotateCw className="h-3.5 w-3.5" /> Rotate 90°
                  </button>
                  <button
                    type="button"
                    onClick={() => updateEdit(selected.id, { flipH: !selected.edits.flipH })}
                    className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium ${
                      selected.edits.flipH
                        ? "border-primary bg-accent text-accent-foreground"
                        : "bg-background hover:bg-muted"
                    }`}
                  >
                    <FlipHorizontal2 className="h-3.5 w-3.5" /> Flip
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "none", label: "Original" },
                    { id: "enhance", label: "Magic Enhance" },
                    { id: "grayscale", label: "Grayscale" },
                    { id: "bw", label: "B&W Document" },
                  ] as Array<{ id: ImageFilter; label: string }>
                ).map((flt) => (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => updateEdit(selected.id, { filter: flt.id })}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      selected.edits.filter === flt.id
                        ? "bg-brand text-primary-foreground"
                        : "bg-muted text-foreground"
                    }`}
                  >
                    {flt.id === "enhance" && <Sparkles className="h-3 w-3" />}
                    {flt.label}
                  </button>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium text-muted-foreground">
                  Brightness (
                  {selected.edits.brightness > 0
                    ? `+${selected.edits.brightness}`
                    : selected.edits.brightness}
                  %)
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={selected.edits.brightness}
                    onChange={(e) =>
                      updateEdit(selected.id, { brightness: Number(e.target.value) })
                    }
                    className="mt-1.5 w-full accent-primary"
                  />
                </label>
                <label className="text-xs font-medium text-muted-foreground">
                  Contrast (
                  {selected.edits.contrast > 0
                    ? `+${selected.edits.contrast}`
                    : selected.edits.contrast}
                  %)
                  <input
                    type="range"
                    min={-40}
                    max={50}
                    value={selected.edits.contrast}
                    onChange={(e) => updateEdit(selected.id, { contrast: Number(e.target.value) })}
                    className="mt-1.5 w-full accent-primary"
                  />
                </label>
              </div>
            </div>
          )}

          <div className="grid gap-4 rounded-3xl border bg-card p-5 shadow-soft sm:grid-cols-3">
            <label className="text-xs font-medium text-muted-foreground">
              Page size
              <select
                className={sel}
                value={size}
                onChange={(e) => setSize(e.target.value as PageSize)}
              >
                {[...Object.keys(PAGE_SIZES), "Auto"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              Orientation
              <select
                className={sel}
                value={landscape ? "l" : "p"}
                onChange={(e) => setLandscape(e.target.value === "l")}
              >
                <option value="p">Portrait</option>
                <option value="l">Landscape</option>
              </select>
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              Images per page
              <select
                className={sel}
                value={perPage}
                onChange={(e) => setPerPage(Number(e.target.value) as 1 | 2 | 4)}
              >
                <option value={1}>1 per page</option>
                <option value={2}>2 per page</option>
                <option value={4}>4 per page (2×2)</option>
              </select>
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              Margin
              <select
                className={sel}
                value={margin}
                onChange={(e) => setMargin(Number(e.target.value))}
              >
                <option value={0}>None (0 pt)</option>
                <option value={20}>Small (20 pt)</option>
                <option value={40}>Medium (40 pt)</option>
                <option value={60}>Large (60 pt)</option>
              </select>
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              Image fitting
              <select
                className={sel}
                value={fitMode}
                onChange={(e) => setFitMode(e.target.value as FitMode)}
              >
                <option value="fit">Fit (Keep ratio)</option>
                <option value="fill">Fill (Cover)</option>
                <option value="original">Original size</option>
              </select>
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              Image quality
              <select
                className={sel}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
              >
                <option value={0.55}>Low (Smallest)</option>
                <option value={0.75}>Medium</option>
                <option value={0.85}>Recommended (85%)</option>
                <option value={0.94}>High (94%)</option>
              </select>
            </label>
            <label className="text-xs font-medium text-muted-foreground sm:col-span-2">
              Output file name
              <input className={sel} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              Page background
              <input
                type="color"
                value={background}
                onChange={(e) => setBackground(e.target.value)}
                className="mt-1 h-10 w-full cursor-pointer rounded-xl border bg-background p-1"
              />
            </label>
          </div>

          <ActionButton disabled={busy} onClick={run}>
            {busy
              ? "Creating PDF…"
              : `Create PDF (${items.length} image${items.length > 1 ? "s" : ""})`}
          </ActionButton>
        </>
      )}

      {output && (
        <ResultCard
          fileName={output.name}
          bytes={output.bytes}
          subtitle={`${output.pages} page${output.pages > 1 ? "s" : ""} · ${fmtSize(output.bytes.length)}`}
          onReset={() => {
            items.forEach((it) => URL.revokeObjectURL(it.url));
            setItems([]);
            setOutput(null);
          }}
        />
      )}
      <Msg {...msg} />
    </ToolShell>
  );
}
