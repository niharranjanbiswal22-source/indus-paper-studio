import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Images,
  Camera,
  FileType,
  Combine,
  Scissors,
  Layers,
  RotateCw,
  PenTool,
  Stamp,
  Hash,
  ImageDown,
  ScanText,
  Minimize2,
  Lock,
  Eye,
  FileSearch,
} from "lucide-react";
import { ToolShell } from "@/components/tool-shell";

export const Route = createFileRoute("/tools")({
  head: () => ({
    meta: [
      { title: "All PDF Tools — INDUS PDF" },
      {
        name: "description",
        content:
          "Explore all offline PDF creation, organization, editing, OCR, compression, and security tools in INDUS PDF.",
      },
    ],
  }),
  component: AllToolsPage,
});

const categories = [
  {
    title: "Create & Scan PDF",
    items: [
      {
        to: "/images-to-pdf",
        name: "Images to PDF",
        desc: "Crop, filter, reorder & combine photos into PDF",
        icon: Images,
        color: "text-k-img",
      },
      {
        to: "/scanner",
        name: "Document Scanner",
        desc: "Camera capture, B&W / enhance filters & multi-page scan",
        icon: Camera,
        color: "text-k-doc",
      },
      {
        to: "/text-to-pdf",
        name: "Text to PDF",
        desc: "Write or import TXT/MD notes into formatted PDF",
        icon: FileType,
        color: "text-k-xls",
      },
    ],
  },
  {
    title: "Organize PDF",
    items: [
      {
        to: "/merge",
        name: "Merge PDF",
        desc: "Combine multiple PDF files in custom order",
        icon: Combine,
        color: "text-k-pdf",
      },
      {
        to: "/split",
        name: "Split PDF",
        desc: "Split by ranges, every page, odd/even, or ZIP",
        icon: Scissors,
        color: "text-k-pink",
      },
      {
        to: "/organize",
        name: "Page Organizer",
        desc: "Visual thumbnails: reorder, duplicate, delete & blank pages",
        icon: Layers,
        color: "text-k-ppt",
      },
      {
        to: "/rotate",
        name: "Rotate PDF",
        desc: "Rotate all pages 90°, 180°, or 270°",
        icon: RotateCw,
        color: "text-k-xls",
      },
    ],
  },
  {
    title: "Edit, Sign & View",
    items: [
      {
        to: "/view",
        name: "PDF Viewer",
        desc: "Zoom, thumbnails & text search inside any PDF",
        icon: Eye,
        color: "text-primary",
      },
      {
        to: "/sign",
        name: "Sign PDF",
        desc: "Draw, type or upload e-signatures & date stamps",
        icon: PenTool,
        color: "text-primary",
      },
      {
        to: "/watermark",
        name: "Watermark & Numbers",
        desc: "Add text watermarks, page numbers, headers & footers",
        icon: Stamp,
        color: "text-k-pink",
      },
      {
        to: "/watermark",
        name: "Page Numbers",
        desc: "Custom page numbering & header/footer text",
        icon: Hash,
        color: "text-k-doc",
      },
    ],
  },
  {
    title: "Convert & OCR",
    items: [
      {
        to: "/pdf-to-images",
        name: "PDF to Images",
        desc: "Export PDF pages as PNG, JPG or ZIP archive",
        icon: ImageDown,
        color: "text-k-img",
      },
      {
        to: "/ocr",
        name: "OCR & Extract Text",
        desc: "Recognize text in scans & images or extract PDF text",
        icon: ScanText,
        color: "text-k-doc",
      },
    ],
  },
  {
    title: "Optimize & Security",
    items: [
      {
        to: "/compress",
        name: "Compress PDF",
        desc: "Real size reduction with Extreme, Balanced & Custom modes",
        icon: Minimize2,
        color: "text-k-xls",
      },
      {
        to: "/protect",
        name: "Protect, Unlock & Redact",
        desc: "AES-256 password lock, unlock, metadata strip & permanent redact",
        icon: Lock,
        color: "text-k-pdf",
      },
      {
        to: "/protect",
        name: "PDF Info & Metadata",
        desc: "Inspect & clean title, author, keywords & properties",
        icon: FileSearch,
        color: "text-k-file",
      },
    ],
  },
] as const;

function AllToolsPage() {
  return (
    <ToolShell
      title="All PDF Tools"
      subtitle="Every tool runs 100% locally in your browser — zero server uploads."
    >
      <div className="space-y-8">
        {categories.map((cat) => (
          <section key={cat.title}>
            <h2 className="mb-3 font-display text-lg font-bold text-foreground">{cat.title}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {cat.items.map((tool) => (
                <Link
                  key={`${cat.title}-${tool.name}`}
                  to={tool.to}
                  className="flex items-center gap-3.5 rounded-2xl border bg-card p-4 shadow-soft transition hover:-translate-y-0.5 hover:border-primary/40"
                >
                  <span
                    className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl tile ${tool.color}`}
                  >
                    <tool.icon className="h-5 w-5 text-primary-foreground" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">{tool.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{tool.desc}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </ToolShell>
  );
}
