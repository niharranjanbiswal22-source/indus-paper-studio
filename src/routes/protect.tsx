import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Lock, Unlock, FileSearch, Eraser, Trash2 } from "lucide-react";
import {
  ToolShell,
  DropZone,
  ActionButton,
  Msg,
  ProgressBar,
  ResultCard,
} from "@/components/tool-shell";
import {
  protectPdf,
  unlockPdf,
  getPdfInfo,
  updatePdfMetadata,
  redactPdfPages,
  download,
  type PdfInfoSummary,
  type RedactBox,
} from "@/lib/pdf-tools";
import { renderPdfPages, type RenderedPage } from "@/lib/pdf-render";

export const Route = createFileRoute("/protect")({
  head: () => ({
    meta: [
      { title: "Protect, Unlock, Metadata & Redact — INDUS PDF" },
      {
        name: "description",
        content:
          "AES-256 PDF password protection, unlock encrypted PDFs, inspect/strip metadata, and permanently redact sensitive areas.",
      },
    ],
  }),
  component: ProtectPage,
});

type SecTab = "protect" | "unlock" | "metadata" | "redact";

function ProtectPage() {
  const [file, setFile] = useState<File | null>(null);
  const [tab, setTab] = useState<SecTab>("protect");

  // Protect
  const [userPassword, setUserPassword] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(false);

  // Unlock
  const [unlockPwd, setUnlockPwd] = useState("");

  // Metadata
  const [info, setInfo] = useState<PdfInfoSummary | null>(null);
  const [metaTitle, setMetaTitle] = useState("");
  const [metaAuthor, setMetaAuthor] = useState("");
  const [metaSubject, setMetaSubject] = useState("");
  const [metaKeywords, setMetaKeywords] = useState("");

  // Redact
  const [redactPages, setRedactPages] = useState<RenderedPage[]>([]);
  const [redactActivePage, setRedactActivePage] = useState(1);
  const [boxes, setBoxes] = useState<RedactBox[]>([]);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragNow, setDragNow] = useState<{ x: number; y: number } | null>(null);

  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ error?: string }>({});
  const [output, setOutput] = useState<{ bytes: Uint8Array; name: string } | null>(null);

  const pick = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setOutput(null);
    setMsg({});
    setBoxes([]);
    setRedactPages([]);
    setInfo(null);
    try {
      const summary = await getPdfInfo(f);
      setInfo(summary);
      setMetaTitle(summary.title);
      setMetaAuthor(summary.author);
      setMetaSubject(summary.subject);
      setMetaKeywords(summary.keywords);
    } catch {
      // Encrypted PDFs will throw on getPdfInfo without password — switch helpful hint
    }
  };

  const loadForRedact = async () => {
    if (!file) return;
    setProgress(5);
    setMsg({});
    try {
      const rendered = await renderPdfPages(file, {
        scale: 1.2,
        format: "image/jpeg",
        quality: 0.86,
        onProgress: (d, t) => setProgress(Math.round((d / t) * 100)),
      });
      setRedactPages(rendered);
      setRedactActivePage(1);
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Could not render PDF for redaction" });
    }
    setProgress(null);
  };

  const runProtect = async () => {
    if (!file) return;
    setBusy(true);
    setMsg({});
    setOutput(null);
    try {
      const bytes = await protectPdf(file, {
        userPassword,
        ownerPassword,
        allowPrint,
        allowCopy,
      });
      const name = `${file.name.replace(/\.pdf$/i, "")}-protected.pdf`;
      download(bytes, name);
      setOutput({ bytes, name });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Encryption failed" });
    }
    setBusy(false);
  };

  const runUnlock = async () => {
    if (!file) return;
    setBusy(true);
    setMsg({});
    setOutput(null);
    try {
      const bytes = await unlockPdf(file, unlockPwd);
      const name = `${file.name.replace(/\.pdf$/i, "")}-unlocked.pdf`;
      download(bytes, name);
      setOutput({ bytes, name });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Unlock failed" });
    }
    setBusy(false);
  };

  const runMeta = async (clearAll: boolean) => {
    if (!file) return;
    setBusy(true);
    setMsg({});
    setOutput(null);
    try {
      const bytes = await updatePdfMetadata(
        file,
        { title: metaTitle, author: metaAuthor, subject: metaSubject, keywords: metaKeywords },
        clearAll,
      );
      const name = `${file.name.replace(/\.pdf$/i, "")}-${clearAll ? "clean" : "meta"}.pdf`;
      download(bytes, name);
      setOutput({ bytes, name });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Metadata update failed" });
    }
    setBusy(false);
  };

  const runRedact = async () => {
    if (!file) return;
    setBusy(true);
    setMsg({});
    setOutput(null);
    setProgress(5);
    try {
      const bytes = await redactPdfPages(file, boxes, (d, t) =>
        setProgress(Math.round((d / t) * 100)),
      );
      const name = `${file.name.replace(/\.pdf$/i, "")}-redacted.pdf`;
      download(bytes, name);
      setOutput({ bytes, name });
    } catch (e) {
      setMsg({ error: e instanceof Error ? e.message : "Redaction failed" });
    }
    setProgress(null);
    setBusy(false);
  };

  const getRel = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
    };
  };

  const currentRedactPage = redactPages.find((p) => p.pageNumber === redactActivePage);
  const currentBoxes = boxes.filter((b) => b.pageIndex === redactActivePage - 1);

  return (
    <ToolShell
      title="Security, Metadata & Redact"
      subtitle="Protect PDFs with AES-256 encryption, unlock protected files, strip metadata, or permanently redact content."
    >
      <DropZone
        accept="application/pdf"
        libraryKind="PDF"
        onFiles={pick}
        label={file ? `${file.name} — choose another PDF` : "Select a PDF"}
      />

      {file && (
        <div className="space-y-5 rounded-3xl border bg-card p-5 shadow-soft">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                { id: "protect", label: "Protect", icon: Lock },
                { id: "unlock", label: "Unlock", icon: Unlock },
                { id: "metadata", label: "Metadata", icon: FileSearch },
                { id: "redact", label: "Redact", icon: Eraser },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  if (t.id === "redact" && redactPages.length === 0) void loadForRedact();
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-semibold ${
                  tab === t.id ? "bg-brand text-primary-foreground shadow-soft" : "bg-muted"
                }`}
              >
                <t.icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            ))}
          </div>

          {tab === "protect" && (
            <div className="space-y-4">
              <p className="text-xs text-muted-foreground">
                Encrypts your PDF locally with ISO 32000-2 <strong>AES-256</strong>. Anyone opening
                the file must enter the password.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium text-muted-foreground">
                  Open Password (required)
                  <input
                    type="password"
                    value={userPassword}
                    onChange={(e) => setUserPassword(e.target.value)}
                    placeholder="Enter strong password"
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </label>
                <label className="text-xs font-medium text-muted-foreground">
                  Owner Permissions Password (optional)
                  <input
                    type="password"
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    placeholder="Defaults to open password"
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-4 text-xs font-medium">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={allowPrint}
                    onChange={(e) => setAllowPrint(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  Allow printing
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={allowCopy}
                    onChange={(e) => setAllowCopy(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  Allow copying text
                </label>
              </div>
              <ActionButton disabled={busy || !userPassword} onClick={runProtect}>
                {busy ? "Encrypting…" : "Protect PDF with AES-256"}
              </ActionButton>
            </div>
          )}

          {tab === "unlock" && (
            <div className="space-y-4">
              <label className="block text-xs font-medium text-muted-foreground">
                Current PDF Password
                <input
                  type="password"
                  value={unlockPwd}
                  onChange={(e) => setUnlockPwd(e.target.value)}
                  placeholder="Enter password to decrypt"
                  className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
              <ActionButton disabled={busy || !unlockPwd} onClick={runUnlock}>
                {busy ? "Unlocking…" : "Unlock & Save Copy"}
              </ActionButton>
            </div>
          )}

          {tab === "metadata" && (
            <div className="space-y-4">
              {info && (
                <div className="grid grid-cols-2 gap-2 rounded-2xl border bg-background p-3.5 text-xs sm:grid-cols-3">
                  <div>
                    <span className="text-muted-foreground">Pages:</span>{" "}
                    <strong>{info.pageCount}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Size:</span>{" "}
                    <strong>{info.firstPageSize}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Producer:</span>{" "}
                    <strong>{info.producer || "—"}</strong>
                  </div>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium text-muted-foreground">
                  Title
                  <input
                    value={metaTitle}
                    onChange={(e) => setMetaTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </label>
                <label className="text-xs font-medium text-muted-foreground">
                  Author
                  <input
                    value={metaAuthor}
                    onChange={(e) => setMetaAuthor(e.target.value)}
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </label>
                <label className="text-xs font-medium text-muted-foreground">
                  Subject
                  <input
                    value={metaSubject}
                    onChange={(e) => setMetaSubject(e.target.value)}
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </label>
                <label className="text-xs font-medium text-muted-foreground">
                  Keywords (comma-separated)
                  <input
                    value={metaKeywords}
                    onChange={(e) => setMetaKeywords(e.target.value)}
                    className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-3">
                <ActionButton disabled={busy} onClick={() => runMeta(false)}>
                  {busy ? "Saving…" : "Save Updated Metadata"}
                </ActionButton>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runMeta(true)}
                  className="rounded-2xl border border-destructive/30 bg-destructive/10 px-5 py-3.5 text-sm font-semibold text-destructive hover:bg-destructive/15"
                >
                  Strip All Metadata
                </button>
              </div>
            </div>
          )}

          {tab === "redact" && (
            <div className="space-y-4">
              <p className="text-xs text-muted-foreground">
                Drag rectangles over sensitive areas below. Applying redaction permanently
                rasterizes the page and <strong>destroys</strong> the underlying text in those boxes
                — it cannot be uncovered.
              </p>

              {currentRedactPage && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span>Page:</span>
                      <select
                        value={redactActivePage}
                        onChange={(e) => setRedactActivePage(Number(e.target.value))}
                        className="rounded-xl border bg-background px-2.5 py-1 font-semibold"
                      >
                        {redactPages.map((p) => (
                          <option key={p.pageNumber} value={p.pageNumber}>
                            {p.pageNumber} of {redactPages.length}
                          </option>
                        ))}
                      </select>
                      <span className="text-muted-foreground">({boxes.length} total boxes)</span>
                    </div>
                    {currentBoxes.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setBoxes((prev) =>
                            prev.filter((b) => b.pageIndex !== redactActivePage - 1),
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Clear page boxes
                      </button>
                    )}
                  </div>

                  <div
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      const p = getRel(e);
                      setDragStart(p);
                      setDragNow(p);
                    }}
                    onPointerMove={(e) => {
                      if (!dragStart) return;
                      setDragNow(getRel(e));
                    }}
                    onPointerUp={() => {
                      if (dragStart && dragNow) {
                        const xPct = Math.min(dragStart.x, dragNow.x);
                        const yPct = Math.min(dragStart.y, dragNow.y);
                        const wPct = Math.abs(dragNow.x - dragStart.x);
                        const hPct = Math.abs(dragNow.y - dragStart.y);
                        if (wPct > 0.01 && hPct > 0.01) {
                          setBoxes((prev) => [
                            ...prev,
                            { pageIndex: redactActivePage - 1, xPct, yPct, wPct, hPct },
                          ]);
                        }
                      }
                      setDragStart(null);
                      setDragNow(null);
                    }}
                    className="relative mx-auto max-w-md touch-none select-none overflow-hidden rounded-2xl border bg-white cursor-crosshair"
                  >
                    <img
                      src={currentRedactPage.dataUrl}
                      alt={`Redact page ${redactActivePage}`}
                      draggable={false}
                      className="block w-full"
                    />
                    {currentBoxes.map((b, i) => (
                      <div
                        key={i}
                        style={{
                          left: `${b.xPct * 100}%`,
                          top: `${b.yPct * 100}%`,
                          width: `${b.wPct * 100}%`,
                          height: `${b.hPct * 100}%`,
                        }}
                        className="pointer-events-none absolute bg-black/90 ring-1 ring-red-500"
                      />
                    ))}
                    {dragStart && dragNow && (
                      <div
                        style={{
                          left: `${Math.min(dragStart.x, dragNow.x) * 100}%`,
                          top: `${Math.min(dragStart.y, dragNow.y) * 100}%`,
                          width: `${Math.abs(dragNow.x - dragStart.x) * 100}%`,
                          height: `${Math.abs(dragNow.y - dragStart.y) * 100}%`,
                        }}
                        className="pointer-events-none absolute bg-black/75 ring-2 ring-red-500"
                      />
                    )}
                  </div>

                  <ActionButton disabled={busy || boxes.length === 0} onClick={runRedact}>
                    {busy
                      ? "Redacting…"
                      : `Apply Permanent Redaction (${boxes.length} box${boxes.length === 1 ? "" : "es"})`}
                  </ActionButton>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {progress !== null && <ProgressBar value={progress} label="Processing pages…" />}
      {output && <ResultCard fileName={output.name} bytes={output.bytes} />}
      <Msg {...msg} />
    </ToolShell>
  );
}
