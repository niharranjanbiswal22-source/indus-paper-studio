import { useNavigate } from "@tanstack/react-router";
import { Download, Trash2, Star, Share2, Pencil, FolderInput } from "lucide-react";
import { fmtSize, shareBlobFile } from "@/lib/pdf-tools";
import {
  kindOf,
  renameFile,
  timeAgo,
  toggleFavorite,
  moveFileToFolder,
  type StoredFile,
  type StoredFolder,
} from "@/lib/file-store";
import { toast } from "sonner";

const color = {
  PDF: "text-k-pdf",
  IMG: "text-k-img",
  DOC: "text-k-doc",
  XLS: "text-k-xls",
  PPT: "text-k-ppt",
  ZIP: "text-k-pink",
  FILE: "text-k-file",
} as const;

export function KindBadge({ name, type }: { name: string; type?: string }) {
  const k = kindOf(name, type);
  return (
    <span
      className={`grid h-13 w-13 shrink-0 place-items-center rounded-2xl tile ${color[k]} shadow-soft`}
    >
      <span className="text-xs font-bold tracking-wide text-primary-foreground">{k}</span>
    </span>
  );
}

export function FileRow({
  f,
  folders,
  onDelete,
  onChanged,
  compact = false,
}: {
  f: StoredFile;
  folders?: StoredFolder[];
  onDelete?: () => void;
  onChanged?: () => void;
  compact?: boolean;
}) {
  const nav = useNavigate();
  const isPdf = kindOf(f.name, f.type) === "PDF";

  const open = () => {
    if (isPdf) {
      void nav({ to: "/view", search: { id: f.id } });
      return;
    }
    const u = URL.createObjectURL(f.blob);
    window.open(u, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  };

  const save = () => {
    const u = URL.createObjectURL(f.blob);
    const a = document.createElement("a");
    a.href = u;
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 30000);
  };

  const share = async () => {
    try {
      const shared = await shareBlobFile(f.blob, f.name);
      if (!shared) {
        save();
        toast.info("Web Share unavailable — downloaded instead.");
      }
    } catch {
      // cancelled
    }
  };

  const doRename = async () => {
    const next = window.prompt("Rename file:", f.name);
    if (next && next.trim() && next.trim() !== f.name) {
      await renameFile(f.id, next.trim());
      onChanged?.();
      toast.success("Renamed");
    }
  };

  const doStar = async () => {
    await toggleFavorite(f.id);
    onChanged?.();
  };

  const doMoveFolder = async () => {
    const folderNames = (folders ?? []).map((x) => x.name);
    const hint = folderNames.length ? `Existing: ${folderNames.join(", ")}\n` : "";
    const target = window.prompt(
      `${hint}Enter folder name (leave blank to remove from folder):`,
      f.folder ?? "",
    );
    if (target === null) return;
    await moveFileToFolder(f.id, target.trim() || undefined);
    onChanged?.();
    toast.success(target.trim() ? `Moved to "${target.trim()}"` : "Removed from folder");
  };

  return (
    <li className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 rounded-2xl px-2 py-2.5 transition hover:bg-muted/60">
      <button type="button" onClick={open} aria-label={`Open ${f.name}`}>
        <KindBadge name={f.name} type={f.type} />
      </button>
      <button type="button" onClick={open} className="min-w-0 text-left">
        <p className="truncate text-sm font-medium text-foreground">{f.name}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span>{fmtSize(f.size)}</span>
          <span>·</span>
          <span>
            {new Date(f.created).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </span>
          {f.folder && (
            <span className="rounded-md bg-accent px-1.5 py-0.5 text-[10px] font-medium text-accent-foreground">
              {f.folder}
            </span>
          )}
        </p>
      </button>
      <div className="flex items-center gap-0.5 text-xs text-muted-foreground">
        {!compact && <span className="mr-1 hidden sm:inline">{timeAgo(f.created)}</span>}
        <button
          type="button"
          onClick={doStar}
          aria-label={f.favorite ? `Unfavourite ${f.name}` : `Favourite ${f.name}`}
          className="rounded-lg p-1.5 hover:bg-muted"
        >
          <Star
            className={`h-4 w-4 ${f.favorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`}
          />
        </button>
        {!compact && (
          <>
            <button
              type="button"
              onClick={doRename}
              aria-label={`Rename ${f.name}`}
              className="rounded-lg p-1.5 hover:bg-muted"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={doMoveFolder}
              aria-label={`Move ${f.name} to folder`}
              className="rounded-lg p-1.5 hover:bg-muted"
            >
              <FolderInput className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={share}
              aria-label={`Share ${f.name}`}
              className="rounded-lg p-1.5 hover:bg-muted"
            >
              <Share2 className="h-4 w-4" />
            </button>
          </>
        )}
        <button
          type="button"
          onClick={save}
          aria-label={`Download ${f.name}`}
          className="rounded-lg p-1.5 hover:bg-muted"
        >
          <Download className="h-4 w-4" />
        </button>
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${f.name}`}
            className="rounded-lg p-1.5 text-destructive hover:bg-muted"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </li>
  );
}
