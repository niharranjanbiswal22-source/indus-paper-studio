import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ToolShell, DropZone, FileList, ActionButton, Msg } from "@/components/tool-shell";
import { imagesToPdf, download, fmtSize, PAGE_SIZES, type PageSize } from "@/lib/pdf-tools";

export const Route = createFileRoute("/images-to-pdf")({
  head: () => ({ meta: [{ title: "Images to PConvert JPG, PNG and WEBP images into a single PDF, privately in your browser.F — Indus PConvert JPG, PNG and WEBP images into a single PDF, privately in your browser.F" }, { name: "description", content: "Convert JPG, PNG and WEBP images into a single PDF, privately in your browser." }, { property: "og:title", content: "Images to PConvert JPG, PNG and WEBP images into a single PDF, privately in your browser.F — Indus PConvert JPG, PNG and WEBP images into a single PDF, privately in your browser.F" }, { property: "og:description", content: "Convert JPG, PNG and WEBP images into a single PDF, privately in your browser." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

const sel = "w-full rounded-xl border bg-card px-3 py-2";

function Page() {
  const [files, setFiles] = useState<File[]>([]);
  const [urls, setUrls] = useState<string[]>([]);
  const [size, setSize] = useState<PageSize>("A4");
  const [landscape, setLandscape] = useState(false);
  const [margin, setMargin] = useState(20);
  const [quality, setQuality] = useState(0.85);
  const [name, setName] = useState("indus-images");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});

  useEffect(() => { const u = files.map((f) => URL.createObjectURL(f)); setUrls(u); return () => u.forEach(URL.revokeObjectURL); }, [files]);

  const add = (f: File[]) => {
    const imgs = f.filter((x) => x.type.startsWith("image/"));
    setMsg(imgs.length < f.length ? { error: "Some files were not images and were skipped." } : {});
    setFiles((p) => [...p, ...imgs]);
  };
  const run = async () => {
    setBusy(true); setMsg({});
    try {
      const bytes = await imagesToPdf(files, { size, landscape, margin, quality });
      download(bytes, `${name.trim() || "indus-images"}.pdf`);
      setMsg({ ok: `PDF created: ${files.length} pages, ${fmtSize(bytes.length)}.` });
    } catch (e) { setMsg({ error: e instanceof Error ? e.message : "Could not create the PDF" }); }
    setBusy(false);
  };

  return (
    <ToolShell title="Images to PDF" subtitle="Each image becomes one page. Reorder them before creating.">
      <DropZone accept="image/*" multiple onFiles={add} label="Select images" />
      {files.length > 0 && (<>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">{urls.map((u, i) => <img key={u} src={u} alt={`Page ${i + 1}`} className="aspect-[3/4] w-full rounded-xl border bg-card object-contain p-1" />)}</div>
        <FileList files={files} onChange={setFiles} />
        <div className="grid gap-4 rounded-3xl border bg-card p-5 sm:grid-cols-2">
          <label className="text-sm">Page size<select className={sel} value={size} onChange={(e) => setSize(e.target.value as PageSize)}>{[...Object.keys(PAGE_SIZES), "Auto"].map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="text-sm">Orientation<select className={sel} value={landscape ? "l" : "p"} onChange={(e) => setLandscape(e.target.value === "l")}><option value="p">Portrait</option><option value="l">Landscape</option></select></label>
          <label className="text-sm">Margin<select className={sel} value={margin} onChange={(e) => setMargin(Number(e.target.value))}><option value={0}>None</option><option value={20}>Small</option><option value={40}>Medium</option><option value={60}>Large</option></select></label>
          <label className="text-sm">Image quality<select className={sel} value={quality} onChange={(e) => setQuality(Number(e.target.value))}><option value={0.5}>Low</option><option value={0.75}>Medium</option><option value={0.92}>High</option></select></label>
          <label className="text-sm sm:col-span-2">File name<input className={sel} value={name} onChange={(e) => setName(e.target.value)} /></label>
        </div>
        <ActionButton disabled={busy} onClick={run}>{busy ? "Creating…" : "Create PDF"}</ActionButton>
      </>)}
      <Msg {...msg} />
    </ToolShell>
  );
}
