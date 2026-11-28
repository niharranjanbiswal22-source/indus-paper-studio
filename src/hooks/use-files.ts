import { useCallback, useEffect, useRef, useState } from "react";
import { listFiles, listFolders, type StoredFile, type StoredFolder } from "@/lib/file-store";

export function useFiles() {
  const [files, setFiles] = useState<StoredFile[] | null>(null);
  const [folders, setFolders] = useState<StoredFolder[]>([]);
  const mountedRef = useRef(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      Promise.all([listFiles().catch(() => []), listFolders().catch(() => [])]).then(
        ([nextFiles, nextFolders]) => {
          if (!mountedRef.current) return;
          setFiles(nextFiles);
          setFolders(nextFolders);
        },
      );
    }, 20);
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
