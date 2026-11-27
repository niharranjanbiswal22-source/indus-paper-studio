import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Stamp, Hash } from "lucide-react";
import { ToolShell, DropZone, ActionButton, Msg, ResultCard } from "@/components/tool-shell";
import { addWatermark, addPageNumbersAndHeaders, download, pageCount } from "@/lib/pdf-tools";

export const Route = createFileRoute("/watermark")({
  head: () => ({
    meta: [
      { title: "Watermark & Page Numbers — INDUS PDF" },
      {
        name: "description",
        content: "Add custom text watermarks, page numbers, headers, and footers to any PDF.",
      },
    ],
  }),
  component: WatermarkPage,
});

function WatermarkPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState(0);
  const [tab, setTab] = useState<"watermark" | "numbers">("watermark");

  // Watermark state
  const [wmText, setWmText] = useState("CONFIDENTIAL");
  const [wmOpacity, setWmOpacity] = useState(0.25);
  const [wmSize, setWmSize] = useState(44);
  const [wmPosition, setWmPosition] = useState<"diagonal" | "center" | "top" | "bottom">(
    "diagonal",
  );
  const [wmColor, setWmColor] = useState("#4263EB");

  // Page numbers state
  const [numFormat, setNumFormat] = useState<"num" | "of" | "slash">("of");
  const [numPos, setNumPos] = useState<
    "bottom-center" | "bottom-right" | "bottom-left" | "top-right" | "top-center"
  >("bottom-center");
  const [headerText, setHeaderText] = useState("");
  const [footerText, setFooterText] = useState("");
  const [startFrom, setStartFrom] = useState(1);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string }>({});
  const [output, setOutput] = useState<{ bytes: Uint8Array; name: string } | null>(null);

  const pick = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setMsg({});
    setOutput(null);
    try {
      setPages(await pageCount(f));
      setFile(f);
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Invalid PDF" });
    }
  };

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setMsg({});
    setOutput(null);
    try {
      const base = file.name.replace(/\.pdf$/i, "");
      if (tab === "watermark") {
        const bytes = await addWatermark(file, {
          text: wmText,
          opacity: wmOpacity,
          fontSize: wmSize,
          angle: 40,
          colorHex: wmColor,
          position: wmPosition,
        });
        const name = `${base}-watermarked.pdf`;
        download(bytes, name);
        setOutput({ bytes, name });
      } else {
        const bytes = await addPageNumbersAndHeaders(file, {
          format: numFormat,
          position: numPos,
          headerText,
          footerText,
          startFrom,
        });
        const name = `${base}-numbered.pdf`;
        download(bytes, name);
        setOutput({ bytes, name });
      }
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Operation failed" });
    }
    setBusy(false);
  };

  return (
    <ToolShell
      title="Watermark & Page Numbers"
      subtitle="Stamp protective text watermarks or add page numbers, headers, and footers across every page."
    >
      <DropZone
        accept="application/pdf"
        libraryKind="PDF"
        onFiles={pick}
        label={file ? `${file.name} (${pages} pages) — choose another` : "Select a PDF"}
      />

      {file && (
        <div className="space-y-5 rounded-3xl border bg-card p-5 shadow-soft">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTab("watermark")}
              className={`inline-flex items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-semibold ${
                tab === "watermark" ? "bg-brand text-primary-foreground shadow-soft" : "bg-muted"
              }`}
            >
              <Stamp className="h-4 w-4" /> Add Watermark
            </button>
            <button
              type="button"
              onClick={() => setTab("numbers")}
              className={`inline-flex items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-semibold ${
                tab === "numbers" ? "bg-brand text-primary-foreground shadow-soft" : "bg-muted"
              }`}
            >
              <Hash className="h-4 w-4" /> Page Numbers &amp; Headers
            </button>
          </div>

          {tab === "watermark" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-medium text-muted-foreground sm:col-span-2">
                Watermark Text
                <input
                  value={wmText}
                  onChange={(e) => setWmText(e.target.value)}
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Placement
                <select
                  value={wmPosition}
                  onChange={(e) => setWmPosition(e.target.value as typeof wmPosition)}
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="diagonal">Diagonal (40°)</option>
                  <option value="center">Center Horizontal</option>
                  <option value="top">Top Header</option>
                  <option value="bottom">Bottom Footer</option>
                </select>
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Color
                <input
                  type="color"
                  value={wmColor}
                  onChange={(e) => setWmColor(e.target.value)}
                  className="mt-1 h-10 w-full cursor-pointer rounded-xl border bg-background p-1"
                />
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Opacity ({Math.round(wmOpacity * 100)}%)
                <input
                  type="range"
                  min={0.08}
                  max={0.85}
                  step={0.05}
                  value={wmOpacity}
                  onChange={(e) => setWmOpacity(Number(e.target.value))}
                  className="mt-1.5 w-full accent-primary"
                />
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Font Size ({wmSize} pt)
                <input
                  type="range"
                  min={14}
                  max={84}
                  step={2}
                  value={wmSize}
                  onChange={(e) => setWmSize(Number(e.target.value))}
                  className="mt-1.5 w-full accent-primary"
                />
              </label>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-medium text-muted-foreground">
                Number Format
                <select
                  value={numFormat}
                  onChange={(e) => setNumFormat(e.target.value as typeof numFormat)}
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="of">Page 1 of {pages}</option>
                  <option value="slash">1 / {pages}</option>
                  <option value="num">1</option>
                </select>
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Position
                <select
                  value={numPos}
                  onChange={(e) => setNumPos(e.target.value as typeof numPos)}
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                >
                  <option value="bottom-center">Bottom Center</option>
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="top-right">Top Right</option>
                  <option value="top-center">Top Center</option>
                </select>
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Header Text (optional)
                <input
                  value={headerText}
                  onChange={(e) => setHeaderText(e.target.value)}
                  placeholder="e.g. INDUS PDF Report"
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Footer Text (optional)
                <input
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  placeholder="e.g. Internal Document"
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
              <label className="text-xs font-medium text-muted-foreground">
                Start Numbering At
                <input
                  type="number"
                  min={1}
                  value={startFrom}
                  onChange={(e) => setStartFrom(Math.max(1, Number(e.target.value)))}
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
            </div>
          )}

          <ActionButton disabled={busy} onClick={run}>
            {busy ? "Applying…" : tab === "watermark" ? "Apply Watermark" : "Apply Page Numbers"}
          </ActionButton>
        </div>
      )}

      {output && <ResultCard fileName={output.name} bytes={output.bytes} />}
      <Msg {...msg} />
    </ToolShell>
  );
}
