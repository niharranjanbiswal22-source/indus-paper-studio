import { createFileRoute, Link } from "@tanstack/react-router";
import { Images, Combine, Scissors, RotateCw, FileText, Minimize2, Lock, PenLine, ScanText, FileType, Stamp, Hash } from "lucide-react";
import { Logo } from "@/components/tool-shell";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Create, Convert, Edit, Protect — Indus PFree PDF tools that run privately on your device: images to PDF, merge, split and rotate.F" }, { name: "description", content: "Free PDF tools that run privately on your device: images to PDF, merge, split and rotate." }, { property: "og:title", content: "Create, Convert, Edit, Protect — Indus PFree PDF tools that run privately on your device: images to PDF, merge, split and rotate.F" }, { property: "og:description", content: "Free PDF tools that run privately on your device: images to PDF, merge, split and rotate." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Index,
});

const ready = [
  { to: "/images-to-pdf", icon: Images, name: "Images to PDF", desc: "Turn JPG, PNG, WEBP photos into one PDF" },
  { to: "/merge", icon: Combine, name: "Merge PDF", desc: "Combine several PDFs in any order" },
  { to: "/split", icon: Scissors, name: "Split PDF", desc: "Extract pages or split by ranges" },
  { to: "/rotate", icon: RotateCw, name: "Rotate PDF", desc: "Rotate every page by 90° or 180°" },
] as const;

const soon = [
  { icon: Minimize2, name: "Compress PDF" }, { icon: Lock, name: "Protect PDF" }, { icon: PenLine, name: "Sign PDF" },
  { icon: ScanText, name: "OCR" }, { icon: FileType, name: "PDF to Word" }, { icon: Stamp, name: "Watermark" },
  { icon: Hash, name: "Page Numbers" }, { icon: FileText, name: "Text to PDF" },
];

function Index() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5"><Logo /><span className="hidden text-sm text-muted-foreground sm:block">Your Documents. Your Control.</span></header>
      <main className="mx-auto max-w-6xl px-5 pb-20">
        <section className="relative overflow-hidden rounded-[2rem] bg-brand p-8 text-primary-foreground shadow-glow sm:p-14">
          <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-primary-foreground/10 blur-2xl" />
          <p className="text-sm font-medium opacity-80">All-in-one PDF studio</p>
          <h1 className="mt-2 max-w-2xl font-display text-4xl font-extrabold leading-tight sm:text-6xl">Create. Convert. Edit. Protect. Share.</h1>
          <p className="mt-4 max-w-xl opacity-90">Every file is processed right in your browser — nothing is uploaded.</p>
          <Link to="/images-to-pdf" className="mt-8 inline-flex rounded-2xl bg-card px-6 py-3 font-semibold text-primary shadow-soft transition active:scale-95">Create PDF from images</Link>
        </section>

        <h2 className="mt-14 font-display text-2xl font-bold">PDF Tools</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ready.map((t) => (
            <Link key={t.to} to={t.to} className="group rounded-3xl border bg-card p-6 shadow-soft transition hover:-translate-y-1 hover:shadow-glow">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-primary transition group-hover:bg-brand group-hover:text-primary-foreground"><t.icon className="h-6 w-6" /></span>
              <h3 className="mt-4 font-semibold">{t.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t.desc}</p>
            </Link>
          ))}
        </div>

        <h2 className="mt-14 font-display text-2xl font-bold">Coming soon</h2>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {soon.map((t) => (
            <div key={t.name} className="flex items-center gap-3 rounded-2xl border border-dashed bg-card/60 p-4 text-muted-foreground">
              <t.icon className="h-5 w-5 shrink-0" /><span className="text-sm font-medium">{t.name}</span>
            </div>
          ))}
        </div>
        <footer className="mt-20 text-center text-sm text-muted-foreground">INDUS PDF · Developed by Nihar Ranjan Biswal</footer>
      </main>
    </div>
  );
}
