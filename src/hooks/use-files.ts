import { useCallback, useEffect, useState } from "react";
import { listFiles, type StoredFile } from "@/lib/file-store";

export function useFiles() {
  const [files, setFiles] = useState<StoredFile[] | null>(null);
  const reload = useCallback(() => { listFiles().then(setFiles).catch(() => setFiles([])); }, []);
  useEffect(() => { reload(); window.addEventListener("indus-files", reload); return () => window.removeEventListener("indus-files", reload); }, [reload]);
  return { files, reload };
}
