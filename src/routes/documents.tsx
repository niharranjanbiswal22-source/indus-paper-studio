import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Search,
  ChevronDown,
  LayoutGrid,
  List,
  FolderPlus,
  Folder,
  FolderUp,
  Star,
  Download,
  Trash2,
  Check,
  X,
} from "lucide-react";
import { FileRow, KindBadge } from "@/components/file-row";
import { useFiles } from "@/hooks/use-files";
import {
  createFolder,
  deleteFile,
  deleteFolder,
  kindOf,
  saveFile,
  toggleFavorite,
  type Kind,
} from "@/lib/file-store";
import { fmtSize, shareBlobFile } from "@/lib/pdf-tools";
import { exportBlobToDevice } from "@/lib/device-files";
import { isNativeCapacitor } from "@/lib/firebase";
import { toast } from "sonner";

export const Route = createFileRoute("/documents")({
  validateSearch: (s: Record<string, unknown>) => ({
    q: typeof s["q"] === "string" ? s["q"] : "",
  }),
  head: () => ({
    meta: [
      { title: "My Documents — INDUS PDF" },
      {
        name: "description",
        content:
          "Manage all PDFs, scans, images, favourites, and folders saved locally in INDUS PDF.",
      },
    ],
  }),
  component: DocumentsPage,
});

const filters = [
  "All",
  "Favourites",
  "PDF",
  "IMG",
  "Created",
  "Scanned",
  "Imported",
  "DOC",
] as const;
const sorts = { date: "Newest", name: "Name", size: "Size" } as const;

function DocumentsPage() {
  const { q } = Route.useSearch();
  const nav = Route.useNavigate();
  const appNav = useNavigate();
  const { files, folders, reload } = useFiles();
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [activeFolder, setActiveFolder] = useState<string | null>(null);
  const [sort, setSort] = useState<keyof typeof sorts>("date");
  const [searching, setSearching] = useState(q !== "");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmFolderDel, setConfirmFolderDel] = useState<string | null>(null);

  const list = useMemo(() => {
    const l = (files ?? []).filter((f) => {
      if (activeFolder && f.folder !== activeFolder) return false;
      if (filter === "Favourites" && !f.favorite) return false;
      if (filter === "Created" && f.source !== "created") return false;
      if (filter === "Scanned" && f.source !== "scanned") return false;
      if (filter === "Imported" && f.source !== "imported") return false;
      if (filter === "PDF" || filter === "IMG" || filter === "DOC") {
        if (kindOf(f.name, f.type) !== (filter as Kind)) return false;
      }
      return f.name.toLowerCase().includes(q.toLowerCase());
    });
    return [...l].sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : sort === "size"
          ? b.size - a.size
          : b.created - a.created,
    );
  }, [files, filter, activeFolder, sort, q]);

  const commitNewFolder = async () => {
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    await createFolder(trimmed);
    setNewFolderName("");
    setCreatingFolder(false);
    reload();
    toast.success(`Folder "${trimmed}" created`);
  };

  return (
    <div className="min-h-screen bg-backdrop sm:py-8">
      <div className="mx-auto min-h-screen max-w-lg bg-card px-5 pb-safe pt-[max(1.25rem,var(--safe-area-inset-top,env(safe-area-inset-top,0px)))] sm:min-h-0 sm:rounded-[2.5rem] sm:pt-6 sm:shadow-glow">
        <header className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-2">
          <Link
            to="/"
            aria-label="Back"
            className="grid h-10 w-10 place-items-center rounded-full hover:bg-muted"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          {searching ? (
            <input
              autoFocus
              value={q}
              onChange={(e) => void nav({ search: { q: e.target.value }, replace: true })}
              placeholder="Search files..."
              className="rounded-full border bg-background px-4 py-2 text-sm outline-hidden"
            />
          ) : (
            <h1 className="text-center font-display text-xl font-bold">Documents</h1>
          )}
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Search"
              onClick={() => setSearching((s) => !s)}
              className="grid h-10 w-10 place-items-center rounded-full hover:bg-muted"
            >
              <Search className="h-5 w-5" />
            </button>
            <label
              title="Import files"
              className="grid h-10 w-10 cursor-pointer place-items-center rounded-full hover:bg-muted"
            >
              <FolderUp className="h-5 w-5 text-primary" />
              <input
                type="file"
                multiple
                className="sr-only"
                onChange={async (e) => {
                  const picked = Array.from(e.target.files ?? []);
                  for (const f of picked) await saveFile(f, f.name, "imported");
                  e.target.value = "";
                  if (picked.length > 0) toast.success(`Imported ${picked.length} file(s)`);
                }}
              />
            </label>
          </div>
        </header>

        <div className="mt-5 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`shrink-0 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                filter === f
                  ? "border-primary bg-primary text-primary-foreground shadow-soft"
                  : "bg-background text-foreground hover:bg-muted"
              }`}
            >
              {f === "IMG" ? "Images" : f}
            </button>
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setCreatingFolder((c) => !c)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-dashed px-3 py-1.5 text-xs font-medium text-primary hover:bg-accent/50"
          >
            <FolderPlus className="h-3.5 w-3.5" /> New Folder
          </button>
          {activeFolder && (
            <button
              type="button"
              onClick={() => {
                setActiveFolder(null);
                setConfirmFolderDel(null);
              }}
              className="shrink-0 rounded-xl bg-muted px-3 py-1.5 text-xs font-medium"
            >
              All Folders ×
            </button>
          )}
          {folders.map((fld) => (
            <div key={fld.name} className="inline-flex shrink-0 items-center">
              <button
                type="button"
                onClick={() => {
                  setConfirmFolderDel(null);
                  setActiveFolder((prev) => (prev === fld.name ? null : fld.name));
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  activeFolder === fld.name
                    ? "border-primary bg-accent text-accent-foreground"
                    : "bg-background"
                }`}
              >
                <Folder className="h-3.5 w-3.5 text-primary" />
                {fld.name}
              </button>
              {activeFolder === fld.name && (
                <button
                  type="button"
                  title={
                    confirmFolderDel === fld.name ? "Tap again to delete folder" : "Delete folder"
                  }
                  onClick={async () => {
                    if (confirmFolderDel !== fld.name) {
                      setConfirmFolderDel(fld.name);
                      toast.info(`Tap × again to delete folder "${fld.name}"`);
                      return;
                    }
                    await deleteFolder(fld.name);
                    setConfirmFolderDel(null);
                    setActiveFolder(null);
                    reload();
                    toast.success("Folder deleted");
                  }}
                  className={`ml-1 rounded-lg px-1.5 py-1 text-xs font-bold hover:bg-muted ${
                    confirmFolderDel === fld.name
                      ? "bg-destructive text-destructive-foreground"
                      : "text-destructive"
                  }`}
                >
                  {confirmFolderDel === fld.name ? "Delete?" : "×"}
                </button>
              )}
            </div>
          ))}
        </div>

        {creatingFolder && (
          <div className="mt-2 flex items-center gap-2">
            <input
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void commitNewFolder()}
              placeholder="Folder name..."
              autoFocus
              className="min-w-0 flex-1 rounded-xl border bg-background px-3 py-1.5 text-xs text-foreground"
            />
            <button
              type="button"
              onClick={() => void commitNewFolder()}
              aria-label="Create folder"
              className="rounded-xl bg-primary p-1.5 text-primary-foreground"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setCreatingFolder(false)}
              aria-label="Cancel folder"
              className="rounded-xl border p-1.5 hover:bg-muted"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">{list.length} Files</span>
          <div className="flex items-center gap-3">
            <div className="flex rounded-lg border bg-background p-0.5">
              <button
                type="button"
                aria-label="List view"
                onClick={() => setViewMode("list")}
                className={`rounded-md p-1.5 ${viewMode === "list" ? "bg-muted text-foreground" : "text-muted-foreground"}`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => setViewMode("grid")}
                className={`rounded-md p-1.5 ${viewMode === "grid" ? "bg-muted text-foreground" : "text-muted-foreground"}`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
            </div>
            <label className="relative flex items-center gap-1 text-xs">
              <span className="text-muted-foreground">Sort:</span>
              <select
                aria-label="Sort by"
                value={sort}
                onChange={(e) => setSort(e.target.value as keyof typeof sorts)}
                className="appearance-none bg-transparent pr-4 font-semibold outline-hidden"
              >
                {Object.entries(sorts).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-0 h-3.5 w-3.5" />
            </label>
          </div>
        </div>

        {files && list.length === 0 && (
          <p className="mt-6 rounded-2xl bg-muted p-6 text-center text-sm text-muted-foreground">
            No matching files found.
          </p>
        )}

        {viewMode === "list" ? (
          <ul className="mt-3 divide-y">
            {list.map((f) => (
              <FileRow
                key={f.id}
                f={f}
                folders={folders}
                onChanged={reload}
                onDelete={async () => {
                  await deleteFile(f.id);
                  reload();
                  toast.success("File deleted");
                }}
              />
            ))}
          </ul>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3">
            {list.map((f) => {
              const isPdf = kindOf(f.name, f.type) === "PDF";
              return (
                <div
                  key={f.id}
                  className="flex flex-col justify-between rounded-2xl border bg-background p-3 shadow-soft"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isPdf) void appNav({ to: "/view", search: { id: f.id } });
                      else if (isNativeCapacitor()) {
                        void shareBlobFile(f.blob, f.name).catch(() => {});
                      } else {
                        const u = URL.createObjectURL(f.blob);
                        window.open(u, "_blank", "noopener,noreferrer");
                        setTimeout(() => URL.revokeObjectURL(u), 60000);
                      }
                    }}
                    className="flex flex-col items-center gap-2 text-center"
                  >
                    <KindBadge name={f.name} type={f.type} />
                    <p className="w-full truncate text-xs font-semibold text-foreground">
                      {f.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">{fmtSize(f.size)}</p>
                  </button>
                  <div className="mt-2 flex items-center justify-between border-t pt-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await toggleFavorite(f.id);
                        reload();
                      }}
                      className="rounded-lg p-1 hover:bg-muted"
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${f.favorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => void exportBlobToDevice(f.blob, f.name)}
                      className="rounded-lg p-1 hover:bg-muted"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (confirmDeleteId !== f.id) {
                          setConfirmDeleteId(f.id);
                          toast.info(`Tap delete again to remove ${f.name}`);
                          return;
                        }
                        setConfirmDeleteId(null);
                        await deleteFile(f.id);
                        reload();
                        toast.success("File deleted");
                      }}
                      className={`rounded-lg p-1 hover:bg-muted ${
                        confirmDeleteId === f.id
                          ? "bg-destructive text-destructive-foreground"
                          : "text-destructive"
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
