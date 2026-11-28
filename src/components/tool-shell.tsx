import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Upload,
  X,
  ArrowUp,
  ArrowDown,
  FolderOpen,
  Settings,
  Sun,
  Moon,
  CheckCircle2,
  Download,
  Share2,
  Eye,
  FileText,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { fmtSize, shareBlobFile } from "@/lib/pdf-tools";
import { exportBlobToDevice, stagePreviewFile } from "@/lib/device-files";
import { isNativeCapacitor } from "@/lib/firebase";
import { useFiles } from "@/hooks/use-files";
import { kindOf, storedFileToFile, type StoredFile } from "@/lib/file-store";
import { useSettings } from "@/lib/settings-store";
import { toast } from "sonner";

export function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const iconCls =
    size === "lg"
      ? "h-11 w-11 rounded-2xl"
      : size === "sm"
        ? "h-8 w-8 rounded-xl"
        : "h-9 w-9 rounded-xl";
  const textCls = size === "lg" ? "text-xl" : "text-lg";
  return (
    <Link to="/" className="flex items-center gap-2.5 group">
      <img
        src="/app-icon.jpg"
        alt="INDUS PDF icon"
        className={`${iconCls} object-cover shadow-soft ring-1 ring-border transition-transform group-hover:scale-105`}
      />
      <span className={`font-display ${textCls} font-extrabold tracking-tight text-foreground`}>
        INDUS <span className="text-primary">PDF</span>
      </span>
    </Link>
  );
}

export function ThemeToggleButton() {
  const { settings, update } = useSettings();
  const isDark =
    settings.theme === "dark" ||
    (settings.theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches);

  return (
    <button
      type="button"
      onClick={() => update({ theme: isDark ? "light" : "dark" })}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="grid h-10 w-10 place-items-center rounded-full border bg-card text-foreground transition hover:bg-muted"
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

export function ToolShell({
  title,
  subtitle,
  children,
  backTo = "/",
  backLabel = "Home",
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  backTo?: "/" | "/tools" | "/documents";
  backLabel?: string;
}) {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/95 pt-[var(--safe-area-inset-top,env(safe-area-inset-top,0px))]">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-3.5">
          <Logo />
          <div className="flex items-center gap-2">
            <Link
              to="/tools"
              className="hidden rounded-full border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted sm:inline-flex"
            >
              All Tools
            </Link>
            <Link
              to="/documents"
              search={{ q: "" }}
              className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted"
            >
              <FolderOpen className="h-3.5 w-3.5 text-primary" />
              <span className="hidden sm:inline">My Files</span>
            </Link>
            <ThemeToggleButton />
            <Link
              to="/settings"
              aria-label="Settings"
              className="grid h-10 w-10 place-items-center rounded-full border bg-card text-foreground transition hover:bg-muted"
            >
              <Settings className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-5 pb-20 pt-6">
        <div className="mb-5 flex items-center gap-3">
          <Link
            to={backTo}
            className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {backLabel}
          </Link>
        </div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">{subtitle}</p>
        <div className="mt-7 space-y-6">{children}</div>
      </main>
      <footer className="border-t py-6 pb-safe text-center text-xs text-muted-foreground">
        <p>INDUS PDF · 100% Private On-Device Processing · Developed by Nihar Ranjan Biswal</p>
        <p className="mt-1 flex justify-center gap-3">
          <Link to="/privacy" className="hover:text-foreground hover:underline">
            Privacy Policy
          </Link>
          <span>·</span>
          <Link to="/terms" className="hover:text-foreground hover:underline">
            Terms &amp; Conditions
          </Link>
        </p>
      </footer>
    </div>
  );
}

export function DropZone({
  accept,
  multiple,
  onFiles,
  label,
  libraryKind,
}: {
  accept: string;
  multiple?: boolean;
  onFiles: (f: File[]) => void;
  label: string;
  libraryKind?: "PDF" | "IMG" | "ANY";
}) {
  const { files } = useFiles();
  const [showLib, setShowLib] = useState(false);

  const matchingLib = (files ?? []).filter((f) => {
    if (!libraryKind || libraryKind === "ANY") {
      if (accept.includes("pdf")) return kindOf(f.name, f.type) === "PDF";
      if (accept.includes("image")) return kindOf(f.name, f.type) === "IMG";
      return true;
    }
    return kindOf(f.name, f.type) === libraryKind;
  });

  const pickFromLib = (sf: StoredFile) => {
    onFiles([storedFileToFile(sf)]);
    if (!multiple) setShowLib(false);
    toast.success(`Loaded ${sf.name}`);
  };

  return (
    <div className="space-y-3">
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          onFiles(Array.from(e.dataTransfer.files));
        }}
        className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-primary/35 bg-card p-8 text-center shadow-soft transition hover:border-primary hover:bg-accent/50 sm:p-10"
      >
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand text-primary-foreground shadow-glow">
          <Upload className="h-6 w-6" />
        </span>
        <span className="font-semibold text-foreground">{label}</span>
        <span className="text-xs text-muted-foreground sm:text-sm">
          Tap to browse or drag &amp; drop · processed 100% offline on your device
        </span>
        <input
          type="file"
          className="sr-only"
          accept={accept}
          multiple={multiple}
          onChange={(e) => {
            onFiles(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </label>

      {matchingLib.length > 0 && (
        <div className="rounded-2xl border bg-card p-3 shadow-soft">
          <button
            type="button"
            onClick={() => setShowLib((s) => !s)}
            className="flex w-full items-center justify-between text-left text-xs font-semibold text-primary"
          >
            <span className="flex items-center gap-2">
              <FolderOpen className="h-4 w-4" />
              Or choose from On-Device Library ({matchingLib.length})
            </span>
            <span>{showLib ? "Hide" : "Browse"}</span>
          </button>
          {showLib && (
            <div className="mt-3 grid max-h-52 gap-2 overflow-y-auto sm:grid-cols-2">
              {matchingLib.map((sf) => (
                <button
                  key={sf.id}
                  type="button"
                  onClick={() => pickFromLib(sf)}
                  className="flex items-center gap-2.5 rounded-xl border bg-background p-2.5 text-left transition hover:border-primary hover:bg-accent/40"
                >
                  <FileText className="h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-foreground">{sf.name}</p>
                    <p className="text-[11px] text-muted-foreground">{fmtSize(sf.size)}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function FileList({
  files,
  onChange,
  meta,
}: {
  files: File[];
  onChange: (f: File[]) => void;
  meta?: (f: File, i: number) => string;
}) {
  if (files.length === 0) return null;
  const move = (i: number, d: number) => {
    const n = [...files];
    const [x] = n.splice(i, 1);
    if (x) n.splice(i + d, 0, x);
    onChange(n);
  };
  return (
    <ul className="space-y-2">
      {files.map((f, i) => (
        <li
          key={`${f.name}-${i}`}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-card p-3 shadow-soft"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">
              {i + 1}. {f.name}
            </p>
            <p className="text-xs text-muted-foreground">
              {fmtSize(f.size)}
              {meta ? ` · ${meta(f, i)}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 gap-1">
            <button
              type="button"
              aria-label="Move up"
              disabled={i === 0}
              onClick={() => move(i, -1)}
              className="rounded-lg p-2 hover:bg-muted disabled:opacity-30"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Move down"
              disabled={i === files.length - 1}
              onClick={() => move(i, 1)}
              className="rounded-lg p-2 hover:bg-muted disabled:opacity-30"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Remove"
              onClick={() => onChange(files.filter((_, j) => j !== i))}
              className="rounded-lg p-2 text-destructive hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ActionButton({
  children,
  className = "",
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...p}
      className={`w-full rounded-2xl bg-brand px-6 py-4 text-sm font-semibold text-primary-foreground shadow-glow transition hover:opacity-95 active:scale-[0.98] disabled:opacity-50 sm:w-auto ${className}`}
    >
      {children}
    </button>
  );
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-soft">
      <div className="mb-2 flex items-center justify-between text-xs font-medium">
        <span className="text-foreground">{label || "Processing…"}</span>
        <span className="text-primary">{clamped}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-brand transition-all duration-300"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

export function ResultCard({
  fileName,
  bytes,
  subtitle,
  isPdf = true,
  onReset,
}: {
  fileName: string;
  bytes: Uint8Array | Blob;
  subtitle?: string;
  isPdf?: boolean;
  onReset?: () => void;
}) {
  const nav = useNavigate();
  const size = bytes instanceof Blob ? bytes.size : bytes.length;
  const blob =
    bytes instanceof Blob
      ? bytes
      : new Blob([bytes as BlobPart], {
          type: isPdf ? "application/pdf" : "application/octet-stream",
        });

  const redownload = () => {
    void exportBlobToDevice(blob, fileName);
  };

  const openPreview = async () => {
    if (isPdf) {
      stagePreviewFile(blob, fileName);
      void nav({ to: "/view", search: { id: "staged" } });
      return;
    }
    if (isNativeCapacitor()) {
      await shareBlobFile(blob, fileName).catch(() => {});
      return;
    }
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const doShare = async () => {
    try {
      const ok = await shareBlobFile(blob, fileName);
      if (!ok) {
        redownload();
        toast.info("Share sheet unavailable on this browser — file downloaded instead.");
      }
    } catch {
      // User cancelled share
    }
  };

  return (
    <div className="rounded-3xl border border-success/30 bg-card p-5 shadow-soft animate-in fade-in slide-in-from-bottom-2">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-success/15 text-success">
          <CheckCircle2 className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-bold text-foreground">Ready: {fileName}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {fmtSize(size)} {subtitle ? `· ${subtitle}` : ""} · Saved to your On-Device Library
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={redownload}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-primary-foreground shadow-glow"
        >
          <Download className="h-3.5 w-3.5" /> Download
        </button>
        <button
          type="button"
          onClick={openPreview}
          className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-4 py-2 text-xs font-medium hover:bg-muted"
        >
          <Eye className="h-3.5 w-3.5" /> Preview
        </button>
        <button
          type="button"
          onClick={doShare}
          className="inline-flex items-center gap-1.5 rounded-xl border bg-background px-4 py-2 text-xs font-medium hover:bg-muted"
        >
          <Share2 className="h-3.5 w-3.5" /> Share
        </button>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="ml-auto rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted"
          >
            Process another
          </button>
        )}
      </div>
    </div>
  );
}

export function Msg({ error, ok }: { error?: string; ok?: string }) {
  if (error) {
    return (
      <p className="rounded-2xl border border-destructive/20 bg-destructive/10 p-3.5 text-sm text-destructive">
        {error}
      </p>
    );
  }
  if (ok) {
    return (
      <p className="rounded-2xl border border-success/20 bg-success/10 p-3.5 text-sm text-success">
        {ok}
      </p>
    );
  }
  return null;
}
