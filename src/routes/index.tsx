import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Images, Combine, Scissors, RotateCw, FileText, FolderUp, Smartphone, Search, MoreHorizontal, Settings } from "lucide-react";
import { Logo } from "@/components/tool-shell";
import { FileRow } from "@/components/file-row";
import { useFiles } from "@/hooks/use-files";
import { saveFile } from "@/lib/file-store";
import { fmtSize } from "@/lib/pdf-tools";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Your Private PDF maker and document manager: images to PDF, merge, split, rotate and your files in one place.ocuments. Your Control. — Indus PPrivate PDF maker and document manager: images to PDF, merge, split, rotate and your files in one place.F" }, { name: "description", content: "Private PDF maker and document manager: images to PDF, merge, split, rotate and your files in one place." }, { property: "og:title", content: "Your Private PDF maker and document manager: images to PDF, merge, split, rotate and your files in one place.ocuments. Your Control. — Indus PPrivate PDF maker and document manager: images to PDF, merge, split, rotate and your files in one place.F" }, { property: "og:description", content: "Private PDF maker and document manager: images to PDF, merge, split, rotate and your files in one place." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Index,
});

const tiles = [
  { to: "/images-to-pdf", icon: Images, name: "Images to PDF", c: "text-k-img" },
  { to: "/merge", icon: Combine, name: "Merge", c: "text-k-pdf" },
  { to: "/split", icon: Scissors, name: "Split", c: "text-k-pink" },
  { to: "/rotate", icon: RotateCw, name: "Rotate", c: "text-k-xls" },
  { to: "/documents", icon: FileText, name: "Documents", c: "text-k-doc" },
] as const;

function Index() {
  const { files } = useFiles();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [est, setEst] = useState<{ used: number; quota: number } | null>(null);
  useEffect(() => { navigator.storage?.estimate?.().then((e) => setEst({ used: e.usage ?? 0, quota: e.quota ?? 0 })); }, [files]);
  const libSize = (files ?? []).reduce((a, f) => a + f.size, 0);
  const pct = est && est.quota ? Math.max(2, Math.min(100, (est.used / est.quota) * 100)) : 2;

  return (
    <div className="min-h-screen bg-backdrop sm:py-10">
      <div className="mx-auto min-h-screen max-w-md bg-card px-5 pb-10 pt-6 sm:min-h-0 sm:rounded-[2.5rem] sm:shadow-glow">
        <header className="grid grid-cols-[2.75rem_1fr_2.75rem] items-center">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-accent font-display font-bold text-primary">NB</span>
          <div className="justify-self-center"><Logo /></div>
          <button aria-label="Settings" className="grid h-11 w-11 place-items-center rounded-full hover:bg-muted"><Settings className="h-5 w-5" /></button>
        </header>

        <form onSubmit={(e) => { e.preventDefault(); void nav({ to: "/documents", search: { q } }); }} className="mt-6 flex items-center rounded-full border px-5 py-3.5">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search files here..." className="min-w-0 flex-1 bg-transparent outline-hidden placeholder:text-muted-foreground" />
          <button aria-label="Search"><Search className="h-5 w-5" /></button>
        </form>

        <section className="mt-6 rounded-3xl bg-linear-to-b from-primary/70 to-secondary p-6 text-primary-foreground shadow-glow">
          <div className="flex items-center gap-4">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary-foreground/20"><Smartphone className="h-6 w-6" /></span>
            <span className="flex-1 text-xl font-medium">On-device Library</span>
            <span className="text-sm font-semibold">{files?.length ?? 0} files</span>
          </div>
          <div className="mt-5 h-1.5 rounded-full bg-primary-foreground/30"><div className="h-full rounded-full bg-k-ppt" style={{ width: `${pct}%` }} /></div>
          <div className="mt-3 flex justify-between text-sm font-medium">
            <span>{fmtSize(libSize)} in library</span>
            <span>{est ? `${fmtSize(Math.max(0, est.quota - est.used))} free` : "…"}</span>
          </div>
        </section>

        <section className="mt-7 grid grid-cols-4 gap-x-2 gap-y-5">
          {tiles.map((t) => (
            <Link key={t.to} to={t.to} className="flex flex-col items-center gap-2 text-center">
              <span className="grid h-[4.5rem] w-[4.5rem] place-items-center rounded-2xl bg-card shadow-soft transition active:scale-95"><span className={`grid h-14 w-14 place-items-center rounded-2xl tile ${t.c}`}><t.icon className="h-6 w-6 text-primary-foreground" /></span></span>
              <span className="text-xs font-medium">{t.name}</span>
            </Link>
          ))}
          <label className="flex cursor-pointer flex-col items-center gap-2 text-center">
            <span className="grid h-[4.5rem] w-[4.5rem] place-items-center rounded-2xl bg-card shadow-soft"><span className="grid h-14 w-14 place-items-center rounded-2xl tile text-k-ppt"><FolderUp className="h-6 w-6 text-primary-foreground" /></span></span>
            <span className="text-xs font-medium">Import</span>
            <input type="file" multiple className="sr-only" onChange={async (e) => { for (const f of Array.from(e.target.files ?? [])) await saveFile(f, f.name, "imported"); e.target.value = ""; }} />
          </label>
          <a href="#soon" className="flex flex-col items-center gap-2 text-center">
            <span className="grid h-[4.5rem] w-[4.5rem] place-items-center rounded-2xl bg-card shadow-soft"><MoreHorizontal className="h-7 w-7 text-muted-foreground" /></span>
            <span className="text-xs font-medium">More</span>
          </a>
        </section>

        <div className="mt-9 flex items-center justify-between"><h2 className="text-xl font-medium">Recent Files</h2><Link to="/documents" search={{ q: "" }} className="text-sm text-primary">See all</Link></div>
        {files && files.length === 0 && <p className="mt-4 rounded-2xl bg-muted p-5 text-center text-sm text-muted-foreground">No files yet. Create a PDF or tap Import.</p>}
        <ul className="mt-2">{(files ?? []).slice(0, 4).map((f) => <FileRow key={f.id} f={f} />)}</ul>

        <section id="soon" className="mt-9">
          <h2 className="text-xl font-medium">Coming soon</h2>
          <p className="mt-2 text-sm text-muted-foreground">Compress · Protect · Sign · OCR · PDF to Word · Watermark · Page Numbers · Text to PDF</p>
        </section>
        <footer className="mt-10 text-center text-xs text-muted-foreground">Developed by Nihar Ranjan Biswal</footer>
      </div>
    </div>
  );
}
