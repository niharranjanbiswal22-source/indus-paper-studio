import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Images,
  Combine,
  Scissors,
  Camera,
  FileText,
  FolderUp,
  Smartphone,
  Search,
  Settings,
  Minimize2,
  PenTool,
  Layers,
  ImageDown,
  ScanText,
  Stamp,
  Lock,
  LayoutGrid,
  Star,
} from "lucide-react";
import { Logo, ThemeToggleButton } from "@/components/tool-shell";
import { FileRow } from "@/components/file-row";
import { useFiles } from "@/hooks/use-files";
import { saveFile } from "@/lib/file-store";
import { fmtSize } from "@/lib/device-files";
import { getInitials, useSettings } from "@/lib/settings-store";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "INDUS PDF — Your Documents. Your Control." },
      {
        name: "description",
        content:
          "Private all-in-one PDF maker, scanner, editor, compressor, OCR, signer, and document manager.",
      },
    ],
  }),
  component: Index,
});

const tiles = [
  { to: "/images-to-pdf", icon: Images, name: "Images to PDF", c: "text-k-img" },
  { to: "/scanner", icon: Camera, name: "Scan Doc", c: "text-k-doc" },
  { to: "/merge", icon: Combine, name: "Merge PDF", c: "text-k-pdf" },
  { to: "/split", icon: Scissors, name: "Split PDF", c: "text-k-pink" },
  { to: "/compress", icon: Minimize2, name: "Compress", c: "text-k-xls" },
  { to: "/sign", icon: PenTool, name: "Sign PDF", c: "text-primary" },
  { to: "/organize", icon: Layers, name: "Organize", c: "text-k-ppt" },
  { to: "/pdf-to-images", icon: ImageDown, name: "PDF to Img", c: "text-k-img" },
  { to: "/ocr", icon: ScanText, name: "OCR Text", c: "text-k-doc" },
  { to: "/watermark", icon: Stamp, name: "Watermark", c: "text-k-pink" },
  { to: "/protect", icon: Lock, name: "Protect", c: "text-k-pdf" },
  { to: "/tools", icon: LayoutGrid, name: "All Tools", c: "text-k-file" },
] as const;

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function Index() {
  const { files, folders, reload } = useFiles();
  const { settings } = useSettings();
  const { user } = useAuth();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [est, setEst] = useState<{ used: number; quota: number } | null>(null);

  useEffect(() => {
    navigator.storage
      ?.estimate?.()
      .then((e) => setEst({ used: e.usage ?? 0, quota: e.quota ?? 0 }))
      .catch(() => {});
  }, [files]);

  const libSize = (files ?? []).reduce((a, f) => a + f.size, 0);
  const pct = est && est.quota ? Math.max(3, Math.min(100, (est.used / est.quota) * 100)) : 4;
  const favorites = (files ?? []).filter((f) => f.favorite);
  const displayName = user?.displayName || settings.userName;
  const initials = getInitials(displayName);

  return (
    <div className="min-h-screen bg-backdrop sm:py-8">
      <div className="mx-auto min-h-screen max-w-lg bg-card px-5 pb-safe pt-[max(1.25rem,var(--safe-area-inset-top,env(safe-area-inset-top,0px)))] sm:min-h-0 sm:rounded-[2.5rem] sm:pt-5 sm:shadow-glow">
        <header className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
          <Link
            to="/auth"
            search={{ mode: "login" }}
            aria-label={user ? `Account: ${displayName}` : "Sign in or Register"}
            className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-accent font-display text-sm font-bold text-primary transition hover:scale-105"
          >
            {user?.photoURL ? (
              <img src={user.photoURL} alt={displayName} className="h-full w-full object-cover" />
            ) : (
              initials
            )}
          </Link>
          <div className="justify-self-center">
            <Logo />
          </div>
          <div className="flex items-center gap-1.5">
            <ThemeToggleButton />
            <Link
              to="/settings"
              aria-label="Settings"
              className="grid h-10 w-10 place-items-center rounded-full border bg-card text-foreground transition hover:bg-muted"
            >
              <Settings className="h-4 w-4" />
            </Link>
          </div>
        </header>

        <div className="mt-5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-muted-foreground">
              {getGreeting()}, {displayName.split(" ")[0] || "Creator"}
            </p>
            <p className="font-display text-base font-bold text-foreground">
              Your Documents. Your Control.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {!user && (
              <Link
                to="/auth"
                search={{ mode: "login" }}
                className="rounded-full border px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-accent"
              >
                Sign in
              </Link>
            )}
            <Link
              to="/documents"
              search={{ q: "" }}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition hover:opacity-90"
            >
              <FileText className="h-3.5 w-3.5" />
              Files ({files?.length ?? 0})
            </Link>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void nav({ to: "/documents", search: { q } });
          }}
          className="mt-4 flex items-center rounded-full border bg-background px-4 py-3 shadow-soft"
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search PDFs, images, folders..."
            className="min-w-0 flex-1 bg-transparent text-sm outline-hidden placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            aria-label="Search"
            className="text-muted-foreground hover:text-primary"
          >
            <Search className="h-4 w-4" />
          </button>
        </form>

        <section className="mt-5 rounded-3xl bg-brand p-5 text-primary-foreground shadow-glow">
          <div className="flex items-center gap-3.5">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/20 backdrop-blur-xs">
              <Smartphone className="h-6 w-6" />
            </span>
            <div className="flex-1">
              <p className="text-lg font-bold leading-tight">On-device Library</p>
              <p className="text-xs text-white/80">100% private · offline ready</p>
            </div>
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">
              {files?.length ?? 0} files
            </span>
          </div>
          <div className="mt-4 h-1.5 rounded-full bg-white/25">
            <div
              className="h-full rounded-full bg-amber-300 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-2.5 flex justify-between text-xs font-medium text-white/90">
            <span>{fmtSize(libSize)} in library</span>
            <span>
              {est ? `${fmtSize(Math.max(0, est.quota - est.used))} free` : "Local IndexedDB"}
            </span>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Link
              to="/images-to-pdf"
              className="flex items-center justify-center gap-1.5 rounded-2xl bg-white/20 px-3 py-2 text-xs font-semibold backdrop-blur-xs transition hover:bg-white/30"
            >
              <Images className="h-3.5 w-3.5" /> Create PDF
            </Link>
            <Link
              to="/scanner"
              className="flex items-center justify-center gap-1.5 rounded-2xl bg-white/20 px-3 py-2 text-xs font-semibold backdrop-blur-xs transition hover:bg-white/30"
            >
              <Camera className="h-3.5 w-3.5" /> Scan Doc
            </Link>
            <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-white/20 px-3 py-2 text-xs font-semibold backdrop-blur-xs transition hover:bg-white/30">
              <FolderUp className="h-3.5 w-3.5" /> Import
              <input
                type="file"
                multiple
                className="sr-only"
                onChange={async (e) => {
                  const picked = Array.from(e.target.files ?? []);
                  for (const f of picked) await saveFile(f, f.name, "imported");
                  e.target.value = "";
                  if (picked.length > 0) {
                    toast.success(`Imported ${picked.length} file${picked.length > 1 ? "s" : ""}`);
                  }
                }}
              />
            </label>
          </div>
        </section>

        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">PDF Tools</h2>
            <Link to="/tools" className="text-xs font-semibold text-primary hover:underline">
              Explore all 14+ tools
            </Link>
          </div>
          <div className="grid grid-cols-4 gap-x-2 gap-y-4">
            {tiles.map((t) => (
              <Link
                key={t.to}
                to={t.to}
                className="flex flex-col items-center gap-1.5 text-center group"
              >
                <span className="grid h-16 w-16 place-items-center rounded-2xl border bg-card shadow-soft transition group-hover:-translate-y-0.5 group-active:scale-95">
                  <span className={`grid h-12 w-12 place-items-center rounded-xl tile ${t.c}`}>
                    <t.icon className="h-5 w-5 text-primary-foreground" />
                  </span>
                </span>
                <span className="text-[11px] font-medium leading-tight text-foreground">
                  {t.name}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {favorites.length > 0 && (
          <section className="mt-7">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 font-display text-base font-bold">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" /> Favourites
              </h2>
              <Link to="/documents" search={{ q: "" }} className="text-xs font-medium text-primary">
                Manage
              </Link>
            </div>
            <ul className="divide-y rounded-2xl border bg-background/60 px-2">
              {favorites.slice(0, 3).map((f) => (
                <FileRow key={f.id} f={f} folders={folders} onChanged={reload} compact />
              ))}
            </ul>
          </section>
        )}

        <section className="mt-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Recent Files</h2>
            <Link
              to="/documents"
              search={{ q: "" }}
              className="text-xs font-semibold text-primary hover:underline"
            >
              See all
            </Link>
          </div>
          {files && files.length === 0 && (
            <div className="mt-3 rounded-2xl border bg-muted/50 p-5 text-center">
              <p className="text-sm font-medium text-foreground">Your library is empty</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Create a PDF from images, scan a document, or tap Import above.
              </p>
            </div>
          )}
          <ul className="mt-2 divide-y">
            {(files ?? []).slice(0, 5).map((f) => (
              <FileRow key={f.id} f={f} folders={folders} onChanged={reload} compact />
            ))}
          </ul>
        </section>

        <footer className="mt-8 border-t pt-5 text-center text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">
            INDUS PDF · Create. Convert. Edit. Protect. Share.
          </p>
          <p className="mt-0.5">Developed by Nihar Ranjan Biswal</p>
          <p className="mt-1.5 flex justify-center gap-3">
            <Link to="/privacy" className="hover:text-foreground hover:underline">
              Privacy Policy
            </Link>
            <span>·</span>
            <Link to="/terms" className="hover:text-foreground hover:underline">
              Terms
            </Link>
          </p>
        </footer>
      </div>
    </div>
  );
}
