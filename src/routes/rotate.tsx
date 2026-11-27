import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ToolShell, DropZone, ActionButton, Msg } from "@/components/tool-shell";
import { rotatePdf, download, pageCount } from "@/lib/pdf-tools";

export const Route = createFileRoute("/rotate")({
  head: () => ({ meta: [{ title: "Rotate PRotate all pages of a PDF by 90, 180 or 270 degrees.F — Indus PRotate all pages of a PDF by 90, 180 or 270 degrees.F" }, { name: "description", content: "Rotate all pages of a PDF by 90, 180 or 270 degrees." }, { property: "og:title", content: "Rotate PRotate all pages of a PDF by 90, 180 or 270 degrees.F — Indus PRotate all pages of a PDF by 90, 180 or 270 degrees.F" }, { property: "og:description", content: "Rotate all pages of a PDF by 90, 180 or 270 degrees." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  const [file, setFile] = useState<File | null>(null);
  const [angle, setAngle] = useState(90);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const pick = async (f: File[]) => { const x = f[0]; if (!x) return; try { await pageCount(x); setFile(x); setMsg({}); } catch (e) { setMsg({ error: e instanceof Error ? e.message : "Invalid file" }); } };
  const run = async () => {
    if (!file) return; setBusy(true);
    try { download(await rotatePdf(file, angle), file.name.replace(/\.pdf$/i, "") + "-rotated.pdf"); setMsg({ ok: "Rotated PDF downloaded." }); }
    catch (e) { setMsg({ error: e instanceof Error ? e.message : "Rotate failed" }); }
    setBusy(false);
  };
  return (
    <ToolShell title="Rotate PDF" subtitle="Rotate every page at once.">
      <DropZone accept="application/pdf" onFiles={pick} label={file ? `${file.name} — choose another` : "Select a PDF"} />
      {file && (<div className="space-y-4 rounded-3xl border bg-card p-5">
        <div className="flex gap-2">{[90, 180, 270].map((a) => <button key={a} onClick={() => setAngle(a)} className={`rounded-xl px-4 py-2 text-sm font-medium ${angle === a ? "bg-brand text-primary-foreground" : "bg-muted"}`}>{a}°</button>)}</div>
        <ActionButton disabled={busy} onClick={run}>{busy ? "Rotating…" : "Rotate PDF"}</ActionButton>
      </div>)}
      <Msg {...msg} />
    </ToolShell>
  );
}
