import { useCallback, useEffect, useState } from "react";
import { listFiles, listFolders, type StoredFile, type StoredFolder } from "@/lib/file-store";

export function useFiles() {
  const [files, setFiles] = useState<StoredFile[] | null>(null);
  const [folders, setFolders] = useState<StoredFolder[]>([]);

  const reload = useCallback(() => {
    listFiles()
      .then(setFiles)
      .catch(() => setFiles([]));
    listFolders()
      .then(setFolders)
      .catch(() => setFolders([]));
  }, []);

  useEffect(() => {
    reload();
    window.addEventListener("indus-files", reload);
    return () => window.removeEventListener("indus-files", reload);
  }, [reload]);

  return { files, folders, reload };
}
