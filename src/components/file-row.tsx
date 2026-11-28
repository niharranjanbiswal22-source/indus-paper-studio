import { useNavigate } from "@tanstack/react-router";
import { Download, Trash2, Star, Share2, Pencil, FolderInput, Check, X } from "lucide-react";
import { useState } from "react";
import { fmtSize, shareBlobFile } from "@/lib/pdf-tools";
import { exportBlobToDevice } from "@/lib/device-files";
import { isNativeCapacitor } from "@/lib/firebase";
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
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(f.name);
  const [movingFolder, setMovingFolder] = useState(false);
  const [draftFolder, setDraftFolder] = useState(f.folder ?? "");
  const [confirmDel, setConfirmDel] = useState(false);

  const open = async () => {
    if (isPdf) {
      void nav({ to: "/view", search: { id: f.id } });
      return;
    }
    if (isNativeCapacitor()) {
      await shareBlobFile(f.blob, f.name).catch(() => {});
      return;
    }
    const u = URL.createObjectURL(f.blob);
    window.open(u, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  };

  const save = () => {
    void exportBlobToDevice(f.blob, f.name);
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

  const commitRename = async () => {
    const next = draftName.trim();
    if (next && next !== f.name) {
      await renameFile(f.id, next);
      onChanged?.();
      toast.success("Renamed");
    }
    setRenaming(false);
  };

  const doStar = async () => {
    await toggleFavorite(f.id);
    onChanged?.();
  };

  const commitMoveFolder = async () => {
    const nextFolder = draftFolder.trim() || undefined;
    await moveFileToFolder(f.id, nextFolder);
    onChanged?.();
    setMovingFolder(false);
    toast.success(nextFolder ? `Moved to "${nextFolder}"` : "Removed from folder");
  };

  return (
    <li className="group rounded-2xl px-2 py-2.5 transition hover:bg-muted/60">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5">
        <button type="button" onClick={() => void open()} aria-label={`Open ${f.name}`}>
          <KindBadge name={f.name} type={f.type} />
        </button>
        <button type="button" onClick={() => void open()} className="min-w-0 text-left">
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
                onClick={() => {
                  setDraftName(f.name);
                  setRenaming((r) => !r);
                  setMovingFolder(false);
                  setConfirmDel(false);
                }}
                aria-label={`Rename ${f.name}`}
                className="rounded-lg p-1.5 hover:bg-muted"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftFolder(f.folder ?? "");
                  setMovingFolder((m) => !m);
                  setRenaming(false);
                  setConfirmDel(false);
                }}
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
          {onDelete && !confirmDel && (
            <button
              type="button"
              onClick={() => {
                setConfirmDel(true);
                setRenaming(false);
                setMovingFolder(false);
              }}
              aria-label={`Delete ${f.name}`}
              className="rounded-lg p-1.5 text-destructive hover:bg-muted"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {renaming && (
        <div className="mt-2 flex items-center gap-1.5 pl-16">
          <input
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void commitRename()}
            className="min-w-0 flex-1 rounded-xl border bg-background px-3 py-1.5 text-xs text-foreground"
            autoFocus
          />
          <button
            type="button"
            onClick={() => void commitRename()}
            aria-label="Save name"
            className="rounded-xl bg-primary p-1.5 text-primary-foreground"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setRenaming(false)}
            aria-label="Cancel rename"
            className="rounded-xl border p-1.5 hover:bg-muted"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {movingFolder && (
        <div className="mt-2 space-y-1.5 pl-16">
          <div className="flex items-center gap-1.5">
            <input
              value={draftFolder}
              onChange={(e) => setDraftFolder(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void commitMoveFolder()}
              placeholder="Folder name (empty removes)"
              className="min-w-0 flex-1 rounded-xl border bg-background px-3 py-1.5 text-xs text-foreground"
              autoFocus
            />
            <button
              type="button"
              onClick={() => void commitMoveFolder()}
              aria-label="Move to folder"
              className="rounded-xl bg-primary p-1.5 text-primary-foreground"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMovingFolder(false)}
              aria-label="Cancel move"
              className="rounded-xl border p-1.5 hover:bg-muted"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {folders && folders.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {folders.map((fld) => (
                <button
                  key={fld.name}
                  type="button"
                  onClick={() => setDraftFolder(fld.name)}
                  className="rounded-lg border bg-background px-2 py-0.5 text-[11px] hover:bg-muted"
                >
                  {fld.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {confirmDel && onDelete && (
        <div className="mt-2 flex items-center justify-end gap-2 pl-16">
          <span className="text-xs text-destructive font-medium">Delete this file?</span>
          <button
            type="button"
            onClick={() => {
              setConfirmDel(false);
              onDelete();
            }}
            className="rounded-xl bg-destructive px-2.5 py-1 text-xs font-semibold text-destructive-foreground"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={() => setConfirmDel(false)}
            className="rounded-xl border px-2.5 py-1 text-xs font-medium hover:bg-muted"
          >
            Cancel
          </button>
        </div>
      )}
    </li>
  );
}
