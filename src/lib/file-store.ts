// Local-only document library in IndexedDB: files never leave the device.
import { sanitizeFilename } from "./device-files";

export type FileSource = "created" | "imported" | "scanned";

export type StoredFile = {
  id: string;
  name: string;
  type: string;
  size: number;
  created: number;
  source: FileSource;
  blob: Blob;
  favorite?: boolean;
  folder?: string;
};

export type StoredFolder = {
  name: string;
  created: number;
};

const DB = "indus-pdf";
const DB_VERSION = 2;
const STORE = "files";
const FOLDERS_STORE = "folders";

let dbPromise: Promise<IDBDatabase> | null = null;
let cachedFiles: StoredFile[] | null = null;
let cachedFolders: StoredFolder[] | null = null;

export function getCachedFiles(): StoredFile[] | null {
  return cachedFiles;
}

export function getCachedFolders(): StoredFolder[] | null {
  return cachedFolders;
}

function emitFilesChanged() {
  cachedFiles = null;
  cachedFolders = null;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("indus-files"));
  }
}

function open(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open(DB, DB_VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(FOLDERS_STORE)) {
        db.createObjectStore(FOLDERS_STORE, { keyPath: "name" });
      }
    };
    r.onsuccess = () => {
      const db = r.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      res(db);
    };
    r.onerror = () => {
      dbPromise = null;
      rej(r.error);
    };
    r.onblocked = () => {
      dbPromise = null;
    };
  });
  return dbPromise;
}

async function tx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => {
    const q = fn(db.transaction(storeName, mode).objectStore(storeName));
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}

export const listFiles = async (): Promise<StoredFile[]> => {
  if (cachedFiles) return cachedFiles;
  const items = await tx<StoredFile[]>(STORE, "readonly", (s) => s.getAll());
  cachedFiles = items.sort((a, b) => b.created - a.created);
  return cachedFiles;
};

export const getFile = async (id: string): Promise<StoredFile | undefined> =>
  tx<StoredFile | undefined>(STORE, "readonly", (s) => s.get(id));

export const deleteFile = async (id: string): Promise<void> => {
  await tx(STORE, "readwrite", (s) => s.delete(id));
  emitFilesChanged();
};

export async function clearAllFiles(): Promise<void> {
  await tx(STORE, "readwrite", (s) => s.clear());
  emitFilesChanged();
}

export async function saveFile(
  blob: Blob,
  name: string,
  source: FileSource,
  opts?: { favorite?: boolean; folder?: string },
): Promise<StoredFile> {
  const safeName = sanitizeFilename(name, "indus-file");
  const f: StoredFile = {
    id: crypto.randomUUID(),
    name: safeName,
    type: blob.type || (safeName.toLowerCase().endsWith(".pdf") ? "application/pdf" : ""),
    size: blob.size,
    created: Date.now(),
    source,
    blob,
    ...(opts?.favorite !== undefined ? { favorite: opts.favorite } : {}),
    ...(opts?.folder !== undefined ? { folder: sanitizeFilename(opts.folder, "Folder") } : {}),
  };
  await tx(STORE, "readwrite", (s) => s.put(f));
  emitFilesChanged();
  return f;
}

export async function updateFile(
  id: string,
  patch: Partial<Omit<StoredFile, "id">>,
): Promise<StoredFile | undefined> {
  const existing = await getFile(id);
  if (!existing) return undefined;
  const updated: StoredFile = { ...existing, ...patch };
  await tx(STORE, "readwrite", (s) => s.put(updated));
  emitFilesChanged();
  return updated;
}

export async function renameFile(id: string, name: string): Promise<StoredFile | undefined> {
  const trimmed = sanitizeFilename(name, "");
  if (!trimmed) return undefined;
  return updateFile(id, { name: trimmed });
}

export async function toggleFavorite(id: string): Promise<StoredFile | undefined> {
  const existing = await getFile(id);
  if (!existing) return undefined;
  return updateFile(id, { favorite: !existing.favorite });
}

export async function moveFileToFolder(
  id: string,
  folder: string | undefined,
): Promise<StoredFile | undefined> {
  const existing = await getFile(id);
  if (!existing) return undefined;
  const updated: StoredFile = { ...existing };
  if (folder) updated.folder = folder;
  else delete updated.folder;
  await tx(STORE, "readwrite", (s) => s.put(updated));
  emitFilesChanged();
  return updated;
}

export async function listFolders(): Promise<StoredFolder[]> {
  if (cachedFolders) return cachedFolders;
  const items = await tx<StoredFolder[]>(FOLDERS_STORE, "readonly", (s) => s.getAll());
  cachedFolders = items.sort((a, b) => a.name.localeCompare(b.name));
  return cachedFolders;
}

export async function createFolder(name: string): Promise<StoredFolder> {
  const clean = name.trim();
  if (!clean) throw new Error("Folder name cannot be empty");
  const folder: StoredFolder = { name: clean, created: Date.now() };
  await tx(FOLDERS_STORE, "readwrite", (s) => s.put(folder));
  emitFilesChanged();
  return folder;
}

export async function deleteFolder(name: string): Promise<void> {
  const files = await listFiles();
  for (const f of files) {
    if (f.folder === name) {
      await moveFileToFolder(f.id, undefined);
    }
  }
  await tx(FOLDERS_STORE, "readwrite", (s) => s.delete(name));
  emitFilesChanged();
}

export function storedFileToFile(sf: StoredFile): File {
  return new File([sf.blob], sf.name, {
    type:
      sf.type ||
      (sf.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream"),
    lastModified: sf.created,
  });
}

export type Kind = "PDF" | "IMG" | "DOC" | "XLS" | "PPT" | "ZIP" | "FILE";

export function kindOf(name: string, type = ""): Kind {
  const e = name.split(".").pop()?.toLowerCase() ?? "";
  if (e === "pdf" || type === "application/pdf") return "PDF";
  if (type.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "heic", "gif"].includes(e))
    return "IMG";
  if (["doc", "docx", "txt", "md", "rtf"].includes(e)) return "DOC";
  if (["xls", "xlsx", "csv"].includes(e)) return "XLS";
  if (["ppt", "pptx"].includes(e)) return "PPT";
  if (e === "zip" || type === "application/zip") return "ZIP";
  return "FILE";
}

export function timeAgo(t: number): string {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}hr ago`;
  return h < 48 ? "Yesterday" : new Date(t).toLocaleDateString();
}
