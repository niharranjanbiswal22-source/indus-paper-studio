import { Link } from "@tanstack/react-router";
import { ArrowLeft, Upload, X, ArrowUp, ArrowDown } from "lucide-react";
import type { ReactNode } from "react";
import { fmtSize } from "@/lib/pdf-tools";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-primary-foreground shadow-glow">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 3h8l4 4v14H6z" /><path d="M9 12h6M9 16h4" /></svg>
      </span>
      <span className="font-display text-lg font-bold tracking-tight">INDUS <span className="text-primary">PDF</span></span>
    </Link>
  );
}

export function ToolShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-5 py-5"><Logo /></header>
      <main className="mx-auto max-w-4xl px-5 pb-20">
        <Link to="/" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> All tools</Link>
        <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-muted-foreground">{subtitle}</p>
        <div className="mt-8 space-y-6">{children}</div>
      </main>
    </div>
  );
}

export function DropZone({ accept, multiple, onFiles, label }: { accept: string; multiple?: boolean; onFiles: (f: File[]) => void; label: string }) {
  return (
    <label
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); onFiles(Array.from(e.dataTransfer.files)); }}
      className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-primary/30 bg-card p-10 text-center transition hover:border-primary hover:bg-accent"
    >
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand text-primary-foreground shadow-glow"><Upload className="h-6 w-6" /></span>
      <span className="font-medium">{label}</span>
      <span className="text-sm text-muted-foreground">or drag and drop here · processed on your device</span>
      <input type="file" className="sr-only" accept={accept} multiple={multiple} onChange={(e) => { onFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
    </label>
  );
}

export function FileList({ files, onChange, meta }: { files: File[]; onChange: (f: File[]) => void; meta?: (f: File, i: number) => string }) {
  const move = (i: number, d: number) => { const n = [...files]; const [x] = n.splice(i, 1); if (x) n.splice(i + d, 0, x); onChange(n); };
  return (
    <ul className="space-y-2">
      {files.map((f, i) => (
        <li key={`${f.name}-${i}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-card p-3 shadow-soft">
          <div className="min-w-0">
            <p className="truncate font-medium">{i + 1}. {f.name}</p>
            <p className="text-xs text-muted-foreground">{fmtSize(f.size)}{meta ? ` · ${meta(f, i)}` : ""}</p>
          </div>
          <div className="flex shrink-0 gap-1">
            <button aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-lg p-2 hover:bg-muted disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
            <button aria-label="Move down" disabled={i === files.length - 1} onClick={() => move(i, 1)} className="rounded-lg p-2 hover:bg-muted disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
            <button aria-label="Remove" onClick={() => onChange(files.filter((_, j) => j !== i))} className="rounded-lg p-2 text-destructive hover:bg-muted"><X className="h-4 w-4" /></button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ActionButton({ children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...p} className="w-full rounded-2xl bg-brand px-6 py-4 font-semibold text-primary-foreground shadow-glow transition active:scale-[0.98] disabled:opacity-50 sm:w-auto">{children}</button>;
}

export function Msg({ error, ok }: { error?: string; ok?: string }) {
  if (error) return <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>;
  if (ok) return <p className="rounded-xl bg-success/10 p-3 text-sm text-success">{ok}</p>;
  return null;
}
