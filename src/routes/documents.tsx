import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft, Search, ChevronDown } from "lucide-react";
import { FileRow } from "@/components/file-row";
import { useFiles } from "@/hooks/use-files";
import { deleteFile, kindOf, type Kind } from "@/lib/file-store";

export const Route = createFileRoute("/documents")({
  validateSearch: (s: Record<string, unknown>) => ({ q: typeof s["q"] === "string" ? s["q"] : "" }),
  head: () => ({ meta: [{ title: "All PDFs and files saved in your on-device Indus PDF library.ocuments — Indus PAll PDFs and files saved in your on-device Indus PDF library.F" }, { name: "description", content: "All PDFs and files saved in your on-device Indus PDF library." }, { property: "og:title", content: "All PDFs and files saved in your on-device Indus PDF library.ocuments — Indus PAll PDFs and files saved in your on-device Indus PDF library.F" }, { property: "og:description", content: "All PDFs and files saved in your on-device Indus PDF library." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

const filters = ["All", "PDF", "IMG", "DOC", "XLS", "PPT"] as const;
const sorts = { date: "Newest", name: "Name", size: "Size" } as const;

function Page() {
  const { q } = Route.useSearch();
  const nav = Route.useNavigate();
  const { files, reload } = useFiles();
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [sort, setSort] = useState<keyof typeof sorts>("date");
  const [searching, setSearching] = useState(q !== "");
  const list = useMemo(() => {
    const l = (files ?? []).filter((f) => (filter === "All" || kindOf(f.name, f.type) === (filter as Kind)) && f.name.toLowerCase().includes(q.toLowerCase()));
    return [...l].sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : sort === "size" ? b.size - a.size : b.created - a.created));
  }, [files, filter, sort, q]);

  return (
    <div className="min-h-screen bg-backdrop sm:py-10">
      <div className="mx-auto min-h-screen max-w-md bg-card px-5 pb-10 pt-6 sm:min-h-0 sm:rounded-[2.5rem] sm:shadow-glow">
        <header className="grid grid-cols-[2.5rem_1fr_2.5rem] items-center">
          <Link to="/" aria-label="Back" className="grid h-10 w-10 place-items-center"><ArrowLeft className="h-6 w-6" /></Link>
          {searching
            ? <input autoFocus value={q} onChange={(e) => void nav({ search: { q: e.target.value }, replace: true })} placeholder="Search files..." className="rounded-full border px-4 py-2 outline-hidden" />
            : <h1 className="text-center text-xl font-medium">Documents</h1>}
          <button aria-label="Search" onClick={() => setSearching((s) => !s)} className="grid h-10 w-10 place-items-center"><Search className="h-6 w-6" /></button>
        </header>
        <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
          {filters.map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`shrink-0 rounded-xl border px-5 py-2.5 text-sm transition ${filter === f ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{f === "IMG" ? "Images" : f}</button>
          ))}
        </div>
        <div className="mt-5 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">{list.length} Files</span>
          <label className="relative flex items-center gap-1 text-sm">Sort By
            <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof sorts)} className="appearance-none bg-transparent pr-5 font-medium outline-hidden">
              {Object.entries(sorts).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select><ChevronDown className="pointer-events-none absolute right-0 h-4 w-4" />
          </label>
        </div>
        {files && list.length === 0 && <p className="mt-6 rounded-2xl bg-muted p-5 text-center text-sm text-muted-foreground">No files found.</p>}
        <ul className="mt-3">{list.map((f) => <FileRow key={f.id} f={f} onDelete={async () => { if (confirm(`Delete ${f.name}?`)) { await deleteFile(f.id); reload(); } }} />)}</ul>
      </div>
    </div>
  );
}
