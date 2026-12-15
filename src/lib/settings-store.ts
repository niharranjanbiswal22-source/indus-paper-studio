import { useCallback, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";
export type DefaultPageSize = "A4" | "A3" | "A5" | "Letter" | "Legal" | "Auto";

export interface AppSettings {
  theme: ThemeMode;
  userName: string;
  defaultPageSize: DefaultPageSize;
  defaultQuality: number;
  defaultMargin: number;
  autoSaveToLibrary: boolean;
}

const KEY = "indus-pdf-settings-v1";

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "light",
  userName: "Nihar Ranjan Biswal",
  defaultPageSize: "A4",
  defaultQuality: 0.85,
  defaultMargin: 20,
  autoSaveToLibrary: true,
};

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "NB";
  if (parts.length === 1) return (parts[0] ?? "N").slice(0, 2).toUpperCase();
  const first = parts[0]?.[0] ?? "N";
  const last = parts[parts.length - 1]?.[0] ?? "B";
  return `${first}${last}`.toUpperCase();
}

export function loadSettings(): AppSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function applyTheme(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  const prefersDark =
    typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const isDark = theme === "dark" || (theme === "system" && prefersDark);
  document.documentElement.classList.toggle("dark", isDark);
}

export function saveSettings(next: AppSettings): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(next));
  applyTheme(next.theme);
  window.dispatchEvent(new Event("indus-settings"));
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    const current = loadSettings();
    applyTheme(current.theme);
    if (
      current.theme !== DEFAULT_SETTINGS.theme ||
      current.userName !== DEFAULT_SETTINGS.userName ||
      current.defaultPageSize !== DEFAULT_SETTINGS.defaultPageSize ||
      current.defaultQuality !== DEFAULT_SETTINGS.defaultQuality ||
      current.defaultMargin !== DEFAULT_SETTINGS.defaultMargin ||
      current.autoSaveToLibrary !== DEFAULT_SETTINGS.autoSaveToLibrary
    ) {
      setSettings(current);
    }
    const onChange = () => {
      const updated = loadSettings();
      setSettings(updated);
      applyTheme(updated.theme);
    };
    window.addEventListener("indus-settings", onChange);
    return () => window.removeEventListener("indus-settings", onChange);
  }, []);

  const update = useCallback((patch: Partial<AppSettings>) => {
    const next = { ...loadSettings(), ...patch };
    saveSettings(next);
    setSettings(next);
  }, []);

  const reset = useCallback(() => {
    saveSettings(DEFAULT_SETTINGS);
    setSettings(DEFAULT_SETTINGS);
  }, []);

  return { settings, update, reset };
}
