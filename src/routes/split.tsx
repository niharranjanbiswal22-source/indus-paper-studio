import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ToolShell, DropZone, ActionButton, Msg } from "@/components/tool-shell";
import { extractPages, download, pageCount, parseRanges } from "@/lib/pdf-tools";

export const Route = createFileRoute("/split")({
  head: () => ({ meta: [{ title: "Split PSplit a PDF into separate files by page ranges, every page, or odd and even pages.F — Indus PSplit a PDF into separate files by page ranges, every page, or odd and even pages.F" }, { name: "description", content: "Split a PDF into separate files by page ranges, every page, or odd and even pages." }, { property: "og:title", content: "Split PSplit a PDF into separate files by page ranges, every page, or odd and even pages.F — Indus PSplit a PDF into separate files by page ranges, every page, or odd and even pages.F" }, { property: "og:description", content: "Split a PDF into separate files by page ranges, every page, or odd and even pages." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

type Mode = "ranges" | "every" | "odd" | "even";

function Page() {
  const [file, setFile] = useState<File | null>(null);
  const [total, setTotal] = useState(0);
  const [mode, setMode] = useState<Mode>("ranges");
  const [ranges, setRanges] = useState("1-2");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const pick = async (f: File[]) => {
    const x = f[0]; if (!x) return; setMsg({});
    try { setTotal(await pageCount(x)); setFile(x); } catch (e) { setMsg({ error: e instanceof Error ? e.message : "Invalid file" }); }
  };
  const run = async () => {
    if (!file) return; setBusy(true); setMsg({});
    try {
      const all = Array.from({ length: total }, (_, i) => i);
      const groups = mode === "ranges" ? parseRanges(ranges, total) : mode === "every" ? all.map((i) => [i]) : [all.filter((i) => (mode === "odd" ? i % 2 === 0 : i % 2 === 1))];
      if (groups.some((g) => g.length === 0)) throw new Error("No pages match this choice");
      const outs = await extractPages(file, groups);
      const base = file.name.replace(/\.pdf$/i, "");
      outs.forEach((b, i) => download(b, `${base}-part${i + 1}.pdf`));
      setMsg({ ok: `Created ${outs.length} file${outs.length > 1 ? "s" : ""}.` });
    } catch (e) { setMsg({ error: e instanceof Error ? e.message : "Split failed" }); }
    setBusy(false);
  };
  return (
    <ToolShell title="Split PDF" subtitle="Pick a PDF and choose how to split it.">
      <DropZone accept="application/pdf" onFiles={pick} label={file ? `${file.name} · ${total} pages — choose another` : "Select a PDF"} />
      {file && (<div className="space-y-4 rounded-3xl border bg-card p-5">
        <div className="flex flex-wrap gap-2">{(["ranges", "every", "odd", "even"] as Mode[]).map((m) => (
          <button key={m} onClick={() => setMode(m)} className={`rounded-xl px-4 py-2 text-sm font-medium ${mode === m ? "bg-brand text-primary-foreground" : "bg-muted"}`}>{{ ranges: "Page ranges", every: "Every page", odd: "Odd pages", even: "Even pages" }[m]}</button>))}</div>
        {mode === "ranges" && <label className="block text-sm">Ranges (each becomes one file), e.g. 1-3, 5<input className="mt-1 w-full rounded-xl border bg-background px-3 py-2" value={ranges} onChange={(e) => setRanges(e.target.value)} /></label>}
        <ActionButton disabled={busy} onClick={run}>{busy ? "Splitting…" : "Split PDF"}</ActionButton>
      </div>)}
      <Msg {...msg} />
    </ToolShell>
  );
}
