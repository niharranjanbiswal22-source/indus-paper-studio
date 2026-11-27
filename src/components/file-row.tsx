import { Download, Trash2 } from "lucide-react";
import { fmtSize } from "@/lib/pdf-tools";
import { kindOf, timeAgo, type StoredFile } from "@/lib/file-store";

const color = { PDF: "text-k-pdf", IMG: "text-k-img", DOC: "text-k-doc", XLS: "text-k-xls", PPT: "text-k-ppt", FILE: "text-k-file" };

export function KindBadge({ name, type }: { name: string; type?: string }) {
  const k = kindOf(name, type);
  return <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl tile ${color[k]}`}><span className="text-sm font-semibold text-primary-foreground">{k}</span></span>;
}

export function FileRow({ f, onDelete }: { f: StoredFile; onDelete?: () => void }) {
  const open = () => { const u = URL.createObjectURL(f.blob); window.open(u, "_blank"); setTimeout(() => URL.revokeObjectURL(u), 60000); };
  const save = () => { const u = URL.createObjectURL(f.blob); const a = document.createElement("a"); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 30000); };
  return (
    <li className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 py-2.5">
      <button onClick={open} aria-label={`Open ${f.name}`}><KindBadge name={f.name} type={f.type} /></button>
      <button onClick={open} className="min-w-0 text-left">
        <p className="truncate text-[15px] text-foreground">{f.name}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{fmtSize(f.size)}&nbsp;&nbsp; {new Date(f.created).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</p>
      </button>
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <span className="mr-1">{timeAgo(f.created)}</span>
        <button onClick={save} aria-label={`Download ${f.name}`} className="rounded-lg p-1.5 hover:bg-muted"><Download className="h-4 w-4" /></button>
        {onDelete && <button onClick={onDelete} aria-label={`Delete ${f.name}`} className="rounded-lg p-1.5 text-destructive hover:bg-muted"><Trash2 className="h-4 w-4" /></button>}
      </div>
    </li>
  );
}
