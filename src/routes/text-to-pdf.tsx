import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Upload } from "lucide-react";
import { ToolShell, ActionButton, Msg, ResultCard } from "@/components/tool-shell";
import { textToPdf, download, PAGE_SIZES, type PageSize } from "@/lib/pdf-tools";

export const Route = createFileRoute("/text-to-pdf")({
  head: () => ({
    meta: [
      { title: "Text to PDF — INDUS PDF" },
      {
        name: "description",
        content:
          "Convert notes, plain text, or Markdown files into cleanly formatted multi-page PDFs.",
      },
    ],
  }),
  component: TextToPdfPage,
});

function TextToPdfPage() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [fontName, setFontName] = useState<"Helvetica" | "TimesRoman" | "Courier">("Helvetica");
  const [fontSize, setFontSize] = useState(12);
  const [pageSize, setPageSize] = useState<Exclude<PageSize, "Auto">>("A4");
  const [margin, setMargin] = useState(50);
  const [includePageNumbers, setIncludePageNumbers] = useState(true);
  const [fileName, setFileName] = useState("indus-notes");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string }>({});
  const [output, setOutput] = useState<{ bytes: Uint8Array; name: string } | null>(null);

  const importTxt = async (f: File | undefined) => {
    if (!f) return;
    const text = await f.text();
    setBody(text);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
    setFileName(f.name.replace(/\.[^.]+$/, ""));
  };

  const run = async () => {
    setBusy(true);
    setMsg({});
    setOutput(null);
    try {
      const bytes = await textToPdf(body, {
        title,
        fontName,
        fontSize,
        pageSize,
        margin,
        includePageNumbers,
      });
      const outName = `${fileName.trim() || "indus-notes"}.pdf`;
      download(bytes, outName, { source: "created" });
      setOutput({ bytes, name: outName });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Could not generate PDF" });
    }
    setBusy(false);
  };

  return (
    <ToolShell
      title="Text to PDF"
      subtitle="Write notes or import a .txt / .md file and format it into a clean multi-page PDF."
    >
      <div className="rounded-3xl border bg-card p-5 shadow-soft space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold">Document Content</span>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border bg-background px-3 py-1.5 text-xs font-semibold text-primary hover:bg-muted">
            <Upload className="h-3.5 w-3.5" /> Load .txt / .md file
            <input
              type="file"
              accept=".txt,.md,.csv,.log,text/plain"
              className="sr-only"
              onChange={(e) => {
                void importTxt(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        </div>

        <label className="block text-xs font-medium text-muted-foreground">
          Document Title (optional)
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Project Meeting Notes"
            className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
          />
        </label>

        <label className="block text-xs font-medium text-muted-foreground">
          Body Text
          <textarea
            rows={10}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Type or paste your text here..."
            className="mt-1 w-full rounded-2xl border bg-background p-3.5 text-sm leading-relaxed text-foreground outline-hidden focus:border-primary"
          />
        </label>
      </div>

      <div className="grid gap-4 rounded-3xl border bg-card p-5 shadow-soft sm:grid-cols-3">
        <label className="text-xs font-medium text-muted-foreground">
          Font
          <select
            value={fontName}
            onChange={(e) => setFontName(e.target.value as typeof fontName)}
            className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value="Helvetica">Helvetica (Sans)</option>
            <option value="TimesRoman">Times Roman (Serif)</option>
            <option value="Courier">Courier (Monospace)</option>
          </select>
        </label>
        <label className="text-xs font-medium text-muted-foreground">
          Font Size ({fontSize} pt)
          <select
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
          >
            {[10, 11, 12, 14, 16, 18].map((s) => (
              <option key={s} value={s}>
                {s} pt
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-muted-foreground">
          Page Size
          <select
            value={pageSize}
            onChange={(e) => setPageSize(e.target.value as Exclude<PageSize, "Auto">)}
            className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
          >
            {Object.keys(PAGE_SIZES).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-muted-foreground">
          Margin
          <select
            value={margin}
            onChange={(e) => setMargin(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value={30}>Narrow (30 pt)</option>
            <option value={50}>Normal (50 pt)</option>
            <option value={72}>Wide (72 pt)</option>
          </select>
        </label>
        <label className="text-xs font-medium text-muted-foreground sm:col-span-2">
          Output Filename
          <input
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
          />
        </label>
        <label className="flex items-center gap-2 text-xs font-medium text-foreground sm:col-span-3">
          <input
            type="checkbox"
            checked={includePageNumbers}
            onChange={(e) => setIncludePageNumbers(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          Add page numbers at bottom center
        </label>
      </div>

      <ActionButton disabled={busy} onClick={run}>
        {busy ? "Generating PDF…" : "Create PDF from Text"}
      </ActionButton>

      {output && <ResultCard fileName={output.name} bytes={output.bytes} />}
      <Msg {...msg} />
    </ToolShell>
  );
}
