import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ToolShell, DropZone, ActionButton, Msg, ResultCard } from "@/components/tool-shell";
import { extractPages, download, pageCount, parseRanges, zipEntries } from "@/lib/pdf-tools";

export const Route = createFileRoute("/split")({
  head: () => ({
    meta: [
      { title: "Split PDF — INDUS PDF" },
      {
        name: "description",
        content: "Split a PDF by page ranges, every page, equal groups, or odd/even pages.",
      },
    ],
  }),
  component: SplitPage,
});

type Mode = "ranges" | "every" | "odd" | "even" | "groups";

function SplitPage() {
  const [file, setFile] = useState<File | null>(null);
  const [total, setTotal] = useState(0);
  const [mode, setMode] = useState<Mode>("ranges");
  const [ranges, setRanges] = useState("1-2");
  const [groupSize, setGroupSize] = useState(2);
  const [asZip, setAsZip] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const [zipOut, setZipOut] = useState<{ blob: Blob; name: string; count: number } | null>(null);

  const pick = async (f: File[]) => {
    const x = f[0];
    if (!x) return;
    setMsg({});
    setZipOut(null);
    try {
      setTotal(await pageCount(x));
      setFile(x);
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Invalid PDF file" });
    }
  };

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setMsg({});
    setZipOut(null);
    try {
      const all = Array.from({ length: total }, (_, i) => i);
      let groups: number[][];
      if (mode === "ranges") {
        groups = parseRanges(ranges, total);
      } else if (mode === "every") {
        groups = all.map((i) => [i]);
      } else if (mode === "groups") {
        const size = Math.max(1, groupSize);
        groups = [];
        for (let i = 0; i < all.length; i += size) {
          groups.push(all.slice(i, i + size));
        }
      } else {
        groups = [all.filter((i) => (mode === "odd" ? i % 2 === 0 : i % 2 === 1))];
      }

      if (groups.some((g) => g.length === 0)) throw new Error("No pages match this selection");
      const outs = await extractPages(file, groups);
      const base = file.name.replace(/\.pdf$/i, "");

      if (asZip && outs.length > 1) {
        const zipBlob = await zipEntries(
          outs.map((data, i) => ({ name: `${base}-part${i + 1}.pdf`, data })),
        );
        const zipName = `${base}-split.zip`;
        download(zipBlob, zipName, { mimeType: "application/zip" });
        setZipOut({ blob: zipBlob, name: zipName, count: outs.length });
      } else {
        outs.forEach((b, i) => download(b, `${base}-part${i + 1}.pdf`));
        setMsg({
          ok: `Created ${outs.length} PDF file${outs.length > 1 ? "s" : ""} and saved to library.`,
        });
      }
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Split failed" });
    }
    setBusy(false);
  };

  const modes: Array<{ id: Mode; label: string }> = [
    { id: "ranges", label: "Page ranges" },
    { id: "every", label: "Every page" },
    { id: "groups", label: "Equal groups" },
    { id: "odd", label: "Odd pages" },
    { id: "even", label: "Even pages" },
  ];

  return (
    <ToolShell
      title="Split PDF"
      subtitle="Extract specific pages, split into intervals, or separate odd & even pages."
    >
      <DropZone
        accept="application/pdf"
        libraryKind="PDF"
        onFiles={pick}
        label={file ? `${file.name} · ${total} pages — choose another` : "Select a PDF to split"}
      />
      {file && (
        <div className="space-y-4 rounded-3xl border bg-card p-5 shadow-soft">
          <div className="flex flex-wrap gap-2">
            {modes.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  mode === m.id
                    ? "bg-brand text-primary-foreground shadow-soft"
                    : "bg-muted text-foreground"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          {mode === "ranges" && (
            <label className="block text-xs font-medium text-muted-foreground">
              Ranges (each comma-separated entry becomes one file), e.g. 1-3, 5
              <input
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                value={ranges}
                onChange={(e) => setRanges(e.target.value)}
              />
            </label>
          )}
          {mode === "groups" && (
            <label className="block text-xs font-medium text-muted-foreground">
              Pages per split file
              <input
                type="number"
                min={1}
                max={Math.max(1, total)}
                value={groupSize}
                onChange={(e) => setGroupSize(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
              />
            </label>
          )}
          {(mode === "every" || mode === "groups" || mode === "ranges") && (
            <label className="flex items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={asZip}
                onChange={(e) => setAsZip(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              Bundle multiple output files into a single ZIP archive
            </label>
          )}
          <ActionButton disabled={busy} onClick={run}>
            {busy ? "Splitting…" : "Split PDF"}
          </ActionButton>
        </div>
      )}
      {zipOut && (
        <ResultCard
          fileName={zipOut.name}
          bytes={zipOut.blob}
          isPdf={false}
          subtitle={`${zipOut.count} PDF parts inside ZIP`}
        />
      )}
      <Msg {...msg} />
    </ToolShell>
  );
}
