import { useCallback, useEffect, useRef, useState } from "react";
import {
  getCachedFiles,
  getCachedFolders,
  listFiles,
  listFolders,
  type StoredFile,
  type StoredFolder,
} from "@/lib/file-store";

export function useFiles() {
  const [files, setFiles] = useState<StoredFile[] | null>(() => getCachedFiles());
  const [folders, setFolders] = useState<StoredFolder[]>(() => getCachedFolders() ?? []);
  const mountedRef = useRef(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(() => {
    const cachedF = getCachedFiles();
    const cachedD = getCachedFolders();
    if (cachedF && cachedD) {
      setFiles(cachedF);
      setFolders(cachedD);
      return;
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      Promise.all([listFiles().catch(() => []), listFolders().catch(() => [])]).then(
        ([nextFiles, nextFolders]) => {
          if (!mountedRef.current) return;
          setFiles(nextFiles);
          setFolders(nextFolders);
        },
      );
    }, 10);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    reload();
    window.addEventListener("indus-files", reload);
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
      window.removeEventListener("indus-files", reload);
    };
  }, [reload]);

  return { files, folders, reload };
}
