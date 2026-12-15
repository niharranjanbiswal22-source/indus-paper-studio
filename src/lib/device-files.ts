import { isNativeCapacitor } from "./firebase";
import { toast } from "sonner";

/** Strip path separators, traversal segments, and control characters from filenames. */
export function sanitizeFilename(raw: string, fallback = "indus-document.pdf"): string {
  const noCtrl = Array.from(raw)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join("");
  const cleaned = noCtrl
    .replace(/\.{2,}/g, "")
    .replace(/[/\\]+/g, "-")
    .replace(/[<>:"|?*]/g, "-")
    .trim()
    .replace(/^[.-]+/, "");
  return cleaned.slice(0, 180) || fallback;
}

/** Yield control back to the browser event loop so the UI stays responsive on mobile devices. */
export function yieldToMain(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("Failed to encode file for device"));
    reader.readAsDataURL(blob);
  });
}

let pendingPreview: { file: File; name: string } | null = null;

/** Stage a freshly generated file in memory so /view can preview it immediately without a popup. */
export function stagePreviewFile(blob: Blob, name: string): void {
  const safeName = sanitizeFilename(name);
  pendingPreview = {
    file: new File([blob], safeName, { type: blob.type || "application/pdf" }),
    name: safeName,
  };
}

export function getStagedPreviewFile(): File | null {
  return pendingPreview?.file ?? null;
}

export function clearStagedPreviewFile(): void {
  pendingPreview = null;
}

async function writeCapacitorFile(
  blob: Blob,
  safeName: string,
): Promise<{ uri: string; label: string }> {
  const { Filesystem, Directory } = await import("@capacitor/filesystem");
  const base64 = await blobToBase64(blob);
  const docPath = `INDUS PDF/${safeName}`;

  try {
    const res = await Filesystem.writeFile({
      path: docPath,
      data: base64,
      directory: Directory.Documents,
      recursive: true,
    });
    return { uri: res.uri, label: `Documents/${docPath}` };
  } catch {
    try {
      const dot = safeName.lastIndexOf(".");
      const stamped =
        dot > 0
          ? `${safeName.slice(0, dot)}-${Date.now().toString().slice(-4)}${safeName.slice(dot)}`
          : `${safeName}-${Date.now().toString().slice(-4)}`;
      const uniqueDocPath = `INDUS PDF/${stamped}`;
      const res = await Filesystem.writeFile({
        path: uniqueDocPath,
        data: base64,
        directory: Directory.Documents,
        recursive: true,
      });
      return { uri: res.uri, label: `Documents/${uniqueDocPath}` };
    } catch {
      const cacheRes = await Filesystem.writeFile({
        path: safeName,
        data: base64,
        directory: Directory.Cache,
        recursive: true,
      });
      return { uri: cacheRes.uri, label: safeName };
    }
  }
}

/**
 * Download or save a Blob to the user's device cleanly across both Web browsers
 * (anchor download) and Capacitor Android APKs (Documents/INDUS PDF via Filesystem).
 */
export async function exportBlobToDevice(blob: Blob, name: string): Promise<void> {
  const safeName = sanitizeFilename(name);
  if (typeof window === "undefined") return;

  if (isNativeCapacitor()) {
    try {
      const saved = await writeCapacitorFile(blob, safeName);
      toast.success(`Saved to ${saved.label}`);
      return;
    } catch {
      toast.error(`Could not write ${safeName} to storage — try Share instead.`);
      return;
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Share a file using Capacitor's native Android Share Sheet inside the APK, or Web Share API
 * on supporting browsers (returning false when unavailable so callers can download instead).
 */
export async function shareDeviceFile(blob: Blob, name: string): Promise<boolean> {
  const safeName = sanitizeFilename(name);
  if (typeof window === "undefined") return false;

  if (isNativeCapacitor()) {
    const { Filesystem, Directory } = await import("@capacitor/filesystem");
    const { Share } = await import("@capacitor/share");
    const base64 = await blobToBase64(blob);
    await Filesystem.writeFile({
      path: safeName,
      data: base64,
      directory: Directory.Cache,
      recursive: true,
    });
    const { uri } = await Filesystem.getUri({
      path: safeName,
      directory: Directory.Cache,
    });
    await Share.share({
      title: safeName,
      url: uri,
      dialogTitle: `Open or Share ${safeName}`,
    });
    return true;
  }

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    const file = new File([blob], safeName, { type: blob.type || "application/pdf" });
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: safeName });
      return true;
    }
  }
  return false;
}

export async function shareBlobFile(blob: Blob, name: string): Promise<boolean> {
  return shareDeviceFile(blob, name);
}

export const fmtSize = (n: number): string => {
  if (n <= 0) return "0 KB";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1000))} KB`;
};
