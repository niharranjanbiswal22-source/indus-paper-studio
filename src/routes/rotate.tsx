import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ToolShell, DropZone, ActionButton, Msg, ResultCard } from "@/components/tool-shell";
import { rotatePdf, download, pageCount } from "@/lib/pdf-tools";

export const Route = createFileRoute("/rotate")({
  head: () => ({
    meta: [
      { title: "Rotate PDF — INDUS PDF" },
      {
        name: "description",
        content: "Rotate all pages of a PDF by 90, 180, or 270 degrees locally.",
      },
    ],
  }),
  component: RotatePage,
});

function RotatePage() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState(0);
  const [angle, setAngle] = useState(90);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string }>({});
  const [output, setOutput] = useState<{ bytes: Uint8Array; name: string } | null>(null);

  const pick = async (f: File[]) => {
    const x = f[0];
    if (!x) return;
    setOutput(null);
    try {
      setPages(await pageCount(x));
      setFile(x);
      setMsg({});
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Invalid PDF file" });
    }
  };

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setMsg({});
    setOutput(null);
    try {
      const bytes = await rotatePdf(file, angle);
      const name = `${file.name.replace(/\.pdf$/i, "")}-rotated.pdf`;
      download(bytes, name);
      setOutput({ bytes, name });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Rotate failed" });
    }
    setBusy(false);
  };

  return (
    <ToolShell
      title="Rotate PDF"
      subtitle="Rotate all pages of a PDF at once (use Page Organizer to rotate individual pages)."
    >
      <DropZone
        accept="application/pdf"
        libraryKind="PDF"
        onFiles={pick}
        label={file ? `${file.name} (${pages} pages) — choose another` : "Select a PDF"}
      />
      {file && (
        <div className="space-y-4 rounded-3xl border bg-card p-5 shadow-soft">
          <div className="flex gap-2">
            {[90, 180, 270].map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAngle(a)}
                className={`rounded-xl px-5 py-2.5 text-sm font-semibold ${
                  angle === a ? "bg-brand text-primary-foreground shadow-soft" : "bg-muted"
                }`}
              >
                {a}° Clockwise
              </button>
            ))}
          </div>
          <ActionButton disabled={busy} onClick={run}>
            {busy ? "Rotating…" : "Rotate PDF"}
          </ActionButton>
        </div>
      )}
      {output && (
        <ResultCard fileName={output.name} bytes={output.bytes} subtitle={`Rotated ${angle}°`} />
      )}
      <Msg {...msg} />
    </ToolShell>
  );
}
