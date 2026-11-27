// Local-only document library in IndexedDB: files never leave the device.
export type StoredFile = { id: string; name: string; type: string; size: number; created: number; source: "created" | "imported"; blob: Blob };
const DB = "indus-pdf", STORE = "files";

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => { const q = fn(db.transaction(STORE, mode).objectStore(STORE)); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
export const listFiles = async () => (await tx<StoredFile[]>("readonly", (s) => s.getAll())).sort((a, b) => b.created - a.created);
export const deleteFile = (id: string) => tx("readwrite", (s) => s.delete(id));
export async function saveFile(blob: Blob, name: string, source: StoredFile["source"]) {
  const f: StoredFile = { id: crypto.randomUUID(), name, type: blob.type, size: blob.size, created: Date.now(), source, blob };
  await tx("readwrite", (s) => s.put(f));
  window.dispatchEvent(new Event("indus-files"));
  return f;
}

export type Kind = "PDF" | "IMG" | "DOC" | "XLS" | "PPT" | "FILE";
export function kindOf(name: string, type = ""): Kind {
  const e = name.split(".").pop()?.toLowerCase() ?? "";
  if (e === "pdf" || type === "application/pdf") return "PDF";
  if (type.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "heic"].includes(e)) return "IMG";
  if (["doc", "docx", "txt"].includes(e)) return "DOC";
  if (["xls", "xlsx", "csv"].includes(e)) return "XLS";
  if (["ppt", "pptx"].includes(e)) return "PPT";
  return "FILE";
}
export function timeAgo(t: number) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now"; if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}hr ago`;
  return h < 48 ? "Yesterday" : new Date(t).toLocaleDateString();
}
