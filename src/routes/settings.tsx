import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Sun, Moon, Monitor, Trash2, RotateCcw, ShieldCheck, LogIn, LogOut } from "lucide-react";
import { ToolShell } from "@/components/tool-shell";
import {
  useSettings,
  getInitials,
  type ThemeMode,
  type DefaultPageSize,
} from "@/lib/settings-store";
import { useAuth } from "@/hooks/use-auth";
import { useFiles } from "@/hooks/use-files";
import { clearAllFiles } from "@/lib/file-store";
import { fmtSize } from "@/lib/device-files";
import { toast } from "sonner";

const PAGE_SIZE_OPTIONS: DefaultPageSize[] = ["A4", "A3", "A5", "Letter", "Legal", "Auto"];

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings & Profile — INDUS PDF" },
      {
        name: "description",
        content: "Customize theme, PDF defaults, storage, and profile for INDUS PDF.",
      },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { settings, update, reset } = useSettings();
  const { user, signOutUser } = useAuth();
  const { files, reload } = useFiles();
  const [confirmClear, setConfirmClear] = useState(false);
  const totalBytes = (files ?? []).reduce((a, f) => a + f.size, 0);

  const themes: Array<{ id: ThemeMode; label: string; icon: typeof Sun }> = [
    { id: "light", label: "Light", icon: Sun },
    { id: "dark", label: "Dark", icon: Moon },
    { id: "system", label: "System", icon: Monitor },
  ];

  return (
    <ToolShell
      title="Settings & Profile"
      subtitle="Manage your account, appearance, PDF defaults, and local storage."
    >
      <section className="space-y-4 rounded-3xl border bg-card p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold">Account &amp; Profile</h2>
          {user ? (
            <button
              type="button"
              onClick={async () => {
                await signOutUser();
                toast.success("Signed out");
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/15"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          ) : (
            <Link
              to="/auth"
              search={{ mode: "login" }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-soft"
            >
              <LogIn className="h-3.5 w-3.5" /> Sign In
            </Link>
          )}
        </div>
        <div className="flex items-center gap-4">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName ?? "Profile"}
              className="h-14 w-14 shrink-0 rounded-2xl object-cover shadow-soft ring-1 ring-border"
            />
          ) : (
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand font-display text-lg font-bold text-primary-foreground shadow-glow">
              {getInitials(user?.displayName || settings.userName)}
            </span>
          )}
          <div className="min-w-0 flex-1 space-y-2">
            {user?.email && (
              <p className="truncate text-xs font-medium text-primary">
                Signed in as {user.email} {user.emailVerified ? "· Verified" : ""}
              </p>
            )}
            <label className="block text-xs font-medium text-muted-foreground">
              Display Name
              <input
                value={settings.userName}
                onChange={(e) => update({ userName: e.target.value })}
                placeholder="Your name"
                className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground outline-hidden focus:border-primary"
              />
            </label>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border bg-card p-5 shadow-soft">
        <h2 className="font-display text-base font-bold">Appearance</h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {themes.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => update({ theme: t.id })}
              className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-semibold transition ${
                settings.theme === t.id
                  ? "border-primary bg-primary text-primary-foreground shadow-soft"
                  : "bg-background hover:bg-muted"
              }`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border bg-card p-5 shadow-soft space-y-4">
        <h2 className="font-display text-base font-bold">Default PDF Preferences</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="text-xs font-medium text-muted-foreground">
            Page Size
            <select
              value={settings.defaultPageSize}
              onChange={(e) => update({ defaultPageSize: e.target.value as DefaultPageSize })}
              className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
            >
              {PAGE_SIZE_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">
            Image Quality
            <select
              value={settings.defaultQuality}
              onChange={(e) => update({ defaultQuality: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
            >
              <option value={0.55}>Low (Compact)</option>
              <option value={0.75}>Medium</option>
              <option value={0.85}>Balanced (85%)</option>
              <option value={0.94}>High (94%)</option>
            </select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">
            Margin
            <select
              value={settings.defaultMargin}
              onChange={(e) => update({ defaultMargin: Number(e.target.value) })}
              className="mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm text-foreground"
            >
              <option value={0}>None (0 pt)</option>
              <option value={20}>Small (20 pt)</option>
              <option value={40}>Medium (40 pt)</option>
              <option value={60}>Large (60 pt)</option>
            </select>
          </label>
        </div>

        <label className="flex items-center justify-between rounded-2xl border bg-background p-3.5 text-sm">
          <span>Auto-save generated PDFs to On-Device Library</span>
          <input
            type="checkbox"
            checked={settings.autoSaveToLibrary}
            onChange={(e) => update({ autoSaveToLibrary: e.target.checked })}
            className="h-4 w-4 accent-primary"
          />
        </label>
      </section>

      <section className="rounded-3xl border bg-card p-5 shadow-soft space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold">On-Device Storage</h2>
            <p className="text-xs text-muted-foreground">
              {files?.length ?? 0} documents stored locally ({fmtSize(totalBytes)})
            </p>
          </div>
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2 text-xs font-semibold text-destructive hover:bg-destructive/15"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear Library
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  await clearAllFiles();
                  reload();
                  setConfirmClear(false);
                  toast.success("On-device library cleared");
                }}
                className="rounded-xl bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground"
              >
                Confirm Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-xl border px-3 py-1.5 text-xs font-medium hover:bg-muted"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t pt-4">
          <span className="text-xs text-muted-foreground">Reset preferences to defaults</span>
          <button
            type="button"
            onClick={() => {
              reset();
              toast.success("Settings reset");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium hover:bg-muted"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Defaults
          </button>
        </div>
      </section>

      <section className="rounded-3xl border bg-card p-5 shadow-soft">
        <div className="flex items-center gap-4">
          <img
            src="/icon-192.png"
            alt="INDUS PDF App Icon"
            decoding="async"
            className="h-20 w-20 rounded-2xl object-cover shadow-soft ring-1 ring-border"
          />
          <div>
            <p className="font-display text-lg font-extrabold">INDUS PDF</p>
            <p className="text-xs font-medium text-primary">Your Documents. Your Control.</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Developed by <strong className="text-foreground">Nihar Ranjan Biswal</strong>
            </p>
            <p className="text-[11px] text-muted-foreground">Package ID: com.niharinduspdf.app</p>
          </div>
        </div>
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-accent/60 p-3.5 text-xs text-accent-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p>
            <strong>Privacy Guarantee:</strong> All PDF creation, merging, splitting, compression,
            OCR, signing, redaction, and AES-256 encryption happen 100% locally on your device. No
            files are ever uploaded to any external server.
          </p>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t pt-4 text-xs font-semibold text-primary">
          <Link to="/privacy" className="hover:underline">
            Privacy Policy
          </Link>
          <span className="text-muted-foreground">·</span>
          <Link to="/terms" className="hover:underline">
            Terms &amp; Conditions
          </Link>
          {user && (
            <>
              <span className="text-muted-foreground">·</span>
              <Link
                to="/auth"
                search={{ mode: "login" }}
                className="text-destructive hover:underline"
              >
                Manage / Delete Account
              </Link>
            </>
          )}
        </div>
      </section>
    </ToolShell>
  );
}
