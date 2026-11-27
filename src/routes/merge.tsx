import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ToolShell, DropZone, FileList, ActionButton, Msg } from "@/components/tool-shell";
import { mergePdfs, download, fmtSize, pageCount } from "@/lib/pdf-tools";

export const Route = createFileRoute("/merge")({
  head: () => ({ meta: [{ title: "Merge PCombine multiple PDF files into one, in the order you choose.F — Indus PCombine multiple PDF files into one, in the order you choose.F" }, { name: "description", content: "Combine multiple PDF files into one, in the order you choose." }, { property: "og:title", content: "Merge PCombine multiple PDF files into one, in the order you choose.F — Indus PCombine multiple PDF files into one, in the order you choose.F" }, { property: "og:description", content: "Combine multiple PDF files into one, in the order you choose." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  const [files, setFiles] = useState<File[]>([]);
  const [pages, setPages] = useState(new Map<File, number>());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const add = async (f: File[]) => {
    setMsg({}); const m = new Map(pages); const good: File[] = [];
    for (const x of f) { try { m.set(x, await pageCount(x)); good.push(x); } catch (e) { setMsg({ error: e instanceof Error ? e.message : "Invalid file" }); } }
    setPages(m); setFiles((p) => [...p, ...good]);
  };
  const run = async () => {
    setBusy(true); setMsg({});
    try { const b = await mergePdfs(files); download(b, "indus-merged.pdf"); setMsg({ ok: `Merged ${files.length} files into ${fmtSize(b.length)}.` }); }
    catch (e) { setMsg({ error: e instanceof Error ? e.message : "Merge failed" }); }
    setBusy(false);
  };
  return (
    <ToolShell title="Merge PDF" subtitle="Add two or more PDFs and arrange their order.">
      <DropZone accept="application/pdf" multiple onFiles={add} label="Select PDF files" />
      <FileList files={files} onChange={setFiles} meta={(f) => `${pages.get(f) ?? "?"} pages`} />
      {files.length > 0 && <ActionButton disabled={busy || files.length < 2} onClick={run}>{busy ? "Merging…" : files.length < 2 ? "Add at least 2 PDFs" : "Merge PDFs"}</ActionButton>}
      <Msg {...msg} />
    </ToolShell>
  );
}
