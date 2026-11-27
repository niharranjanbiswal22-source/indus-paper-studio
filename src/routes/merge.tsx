import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  ToolShell,
  DropZone,
  FileList,
  ActionButton,
  Msg,
  ResultCard,
} from "@/components/tool-shell";
import { mergePdfs, download, pageCount } from "@/lib/pdf-tools";

export const Route = createFileRoute("/merge")({
  head: () => ({
    meta: [
      { title: "Merge PDF — INDUS PDF" },
      {
        name: "description",
        content:
          "Combine multiple PDF files into one in the exact order you choose, privately on your device.",
      },
    ],
  }),
  component: MergePage,
});

function MergePage() {
  const [files, setFiles] = useState<File[]>([]);
  const [pages, setPages] = useState(new Map<File, number>());
  const [outName, setOutName] = useState("indus-merged");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string }>({});
  const [output, setOutput] = useState<{
    bytes: Uint8Array;
    name: string;
    totalPages: number;
  } | null>(null);

  const add = async (f: File[]) => {
    setMsg({});
    setOutput(null);
    const m = new Map(pages);
    const good: File[] = [];
    for (const x of f) {
      try {
        m.set(x, await pageCount(x));
        good.push(x);
      } catch (e) {
        setMsg({ error: e instanceof Error ? e.message : "Invalid PDF file" });
      }
    }
    setPages(m);
    setFiles((p) => [...p, ...good]);
  };

  const run = async () => {
    setBusy(true);
    setMsg({});
    setOutput(null);
    try {
      const bytes = await mergePdfs(files);
      const name = `${outName.trim() || "indus-merged"}.pdf`;
      const totalPages = files.reduce((acc, f) => acc + (pages.get(f) ?? 0), 0);
      download(bytes, name, { source: "created" });
      setOutput({ bytes, name, totalPages });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Merge failed" });
    }
    setBusy(false);
  };

  return (
    <ToolShell
      title="Merge PDF"
      subtitle="Add two or more PDFs, arrange their order, and combine them into one file."
    >
      <DropZone
        accept="application/pdf"
        multiple
        libraryKind="PDF"
        onFiles={add}
        label="Select PDF files to merge"
      />
      <FileList files={files} onChange={setFiles} meta={(f) => `${pages.get(f) ?? "?"} pages`} />
      {files.length > 0 && (
        <div className="space-y-4 rounded-3xl border bg-card p-5 shadow-soft">
          <label className="block text-xs font-medium text-muted-foreground">
            Output file name
            <input
              value={outName}
              onChange={(e) => setOutName(e.target.value)}
              className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
            />
          </label>
          <ActionButton disabled={busy || files.length < 2} onClick={run}>
            {busy
              ? "Merging…"
              : files.length < 2
                ? "Add at least 2 PDFs"
                : `Merge ${files.length} PDFs`}
          </ActionButton>
        </div>
      )}
      {output && (
        <ResultCard
          fileName={output.name}
          bytes={output.bytes}
          subtitle={`${output.totalPages} total pages merged`}
          onReset={() => {
            setFiles([]);
            setOutput(null);
          }}
        />
      )}
      <Msg {...msg} />
    </ToolShell>
  );
}
