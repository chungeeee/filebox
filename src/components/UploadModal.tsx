"use client";

import { useState, useRef, useCallback } from "react";

interface UploadModalProps {
  currentPath: string;
  onClose: () => void;
  onComplete: () => void;
  initialFiles?: File[];
}

interface UploadFile {
  file: File;
  relativePath: string; // For folder uploads (e.g. "photos/2024/img.jpg")
  status: "pending" | "uploading" | "done" | "error";
  progress: number;
  error?: string;
  retryCount: number;
  speed: string;
}

const MAX_RETRIES = 3;
const UPLOAD_TIMEOUT = 10 * 60 * 1000; // 10 minutes

export default function UploadModal({ currentPath, onClose, onComplete }: UploadModalProps) {
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);

  const addFiles = useCallback((newFiles: FileList | File[]) => {
    const items = Array.from(newFiles).map((file) => ({
      file,
      relativePath: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
      status: "pending" as const,
      progress: 0,
      retryCount: 0,
      speed: "",
    }));
    // Sort by path so parent-folder files come first
    items.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
    setFiles((prev) => [...prev, ...items]);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (e.dataTransfer.files.length > 0) {
        addFiles(e.dataTransfer.files);
      }
    },
    [addFiles]
  );

  const uploadFile = (index: number, retryCount: number = 0): Promise<void> => {
    return new Promise((resolve) => {
      setFiles((prev) => {
        const f = prev[index];
        if (!f || (f.status !== "pending" && f.status !== "error")) {
          resolve();
          return prev;
        }
        return prev.map((item, i) =>
          i === index ? { ...item, status: "uploading" as const, progress: 0, error: undefined, speed: "" } : item
        );
      });

      const currentFiles = files;
      const fileInfo = currentFiles[index];
      if (!fileInfo) { resolve(); return; }

      const targetFile = fileInfo.file;
      const relativePath = fileInfo.relativePath;

      const formData = new FormData();
      formData.append("files", targetFile);

      if (relativePath && relativePath !== targetFile.name) {
        formData.append("relativePaths", relativePath);
      }

      const xhr = new XMLHttpRequest();
      xhrRef.current = xhr;
      const startTime = Date.now();

      xhr.upload.addEventListener("progress", (e) => {
        if (e.lengthComputable) {
          const pct = Math.round((e.loaded / e.total) * 100);

          // Compute speed
          const elapsed = (Date.now() - startTime) / 1000;
          let speed = "";
          if (elapsed > 0.5) {
            const bytesPerSec = e.loaded / elapsed;
            if (bytesPerSec < 1024) speed = `${Math.round(bytesPerSec)} B/s`;
            else if (bytesPerSec < 1024 * 1024) speed = `${(bytesPerSec / 1024).toFixed(1)} KB/s`;
            else speed = `${(bytesPerSec / 1024 / 1024).toFixed(1)} MB/s`;

            // Time remaining
            const remaining = (e.total - e.loaded) / bytesPerSec;
            if (remaining < 60) speed += ` (${Math.round(remaining)}s)`;
            else speed += ` (${Math.round(remaining / 60)}m)`;
          }

          setFiles((prev) =>
            prev.map((item, i) => i === index ? { ...item, progress: pct, speed } : item)
          );
        }
      });

      xhr.addEventListener("load", () => {
        xhrRef.current = null;
        if (xhr.status >= 200 && xhr.status < 300) {
          setFiles((prev) =>
            prev.map((item, i) => i === index ? { ...item, status: "done" as const, progress: 100, speed: "" } : item)
          );
          resolve();
        } else {
          let errMsg = "Upload failed";
          try { errMsg = JSON.parse(xhr.responseText).error || errMsg; } catch {}

          // Retry
          if (retryCount < MAX_RETRIES && xhr.status >= 500) {
            setFiles((prev) =>
              prev.map((item, i) => i === index ? { ...item, status: "pending" as const, progress: 0, retryCount: retryCount + 1, speed: "", error: `Retrying ${retryCount + 1}/${MAX_RETRIES}...` } : item)
            );
            setTimeout(() => uploadFile(index, retryCount + 1).then(resolve), 1000 * (retryCount + 1));
          } else {
            setFiles((prev) =>
              prev.map((item, i) => i === index ? { ...item, status: "error" as const, error: errMsg, speed: "" } : item)
            );
            resolve();
          }
        }
      });

      xhr.addEventListener("error", () => {
        xhrRef.current = null;
        // Retry on network error
        if (retryCount < MAX_RETRIES) {
          setFiles((prev) =>
            prev.map((item, i) => i === index ? { ...item, status: "pending" as const, progress: 0, retryCount: retryCount + 1, speed: "", error: `Retrying ${retryCount + 1}/${MAX_RETRIES}...` } : item)
          );
          setTimeout(() => uploadFile(index, retryCount + 1).then(resolve), 1000 * (retryCount + 1));
        } else {
          setFiles((prev) =>
            prev.map((item, i) => i === index ? { ...item, status: "error" as const, error: "Network error", speed: "" } : item)
          );
          resolve();
        }
      });

      xhr.addEventListener("timeout", () => {
        xhrRef.current = null;
        setFiles((prev) =>
          prev.map((item, i) => i === index ? { ...item, status: "error" as const, error: "Timed out (10 min)", speed: "" } : item)
        );
        resolve();
      });

      xhr.timeout = UPLOAD_TIMEOUT;
      xhr.open("POST", `/api/files/upload?path=${encodeURIComponent(currentPath)}`);
      xhr.send(formData);
    });
  };

  const handleUpload = async () => {
    if (files.length === 0) return;
    setUploading(true);
    setCancelled(false);

    for (let i = 0; i < files.length; i++) {
      if (cancelled) break;
      const f = files[i];
      if (f && (f.status === "pending" || f.status === "error")) {
        await uploadFile(i, f.retryCount);
      }
    }

    setUploading(false);
    xhrRef.current = null;
    setFiles((prev) => {
      const hasErrors = prev.some((f) => f.status === "error");
      if (!hasErrors && !cancelled) {
        setTimeout(onComplete, 500);
      }
      return prev;
    });
  };

  const handleCancel = () => {
    setCancelled(true);
    if (xhrRef.current) {
      xhrRef.current.abort();
      xhrRef.current = null;
    }
  };

  const handleRetryErrors = () => {
    setFiles((prev) =>
      prev.map((f) => f.status === "error" ? { ...f, status: "pending" as const, progress: 0, error: undefined, retryCount: 0, speed: "" } : f)
    );
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const totalSize = files.reduce((sum, f) => sum + f.file.size, 0);
  const doneCount = files.filter((f) => f.status === "done").length;
  const errorCount = files.filter((f) => f.status === "error").length;

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + " MB";
    return (bytes / 1024 / 1024 / 1024).toFixed(1) + " GB";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-[var(--bg-secondary)] rounded-xl w-full max-w-lg mx-4 max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-lg font-semibold">Upload</h2>
            {uploading && (
              <p className="text-xs text-[var(--text-secondary)]">
                {doneCount}/{files.length} done{errorCount > 0 ? ` | ${errorCount} failed` : ""}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-[var(--text-secondary)] hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Drop zone */}
        <div className="px-5 py-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors
              ${dragOver ? "border-[var(--accent)] bg-[var(--accent)]/10" : "border-white/20 hover:border-white/40"}`}
          >
            <svg className="w-10 h-10 mx-auto mb-2 text-[var(--text-secondary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            <p className="text-sm text-[var(--text-secondary)]">
              Drag files here or click to browse
            </p>
            <input
              ref={inputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <input
              ref={(el) => {
                (folderInputRef as React.MutableRefObject<HTMLInputElement | null>).current = el;
                if (el) el.setAttribute("webkitdirectory", "");
              }}
              type="file"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        </div>
        <div className="px-5 pb-4">
          <button
            onClick={() => folderInputRef.current?.click()}
            className="w-full px-3 py-1.5 text-sm text-[var(--text-secondary)] hover:text-white bg-[var(--bg-card)] hover:bg-white/10 rounded-lg border border-white/10 transition-colors"
          >
            Choose folder
          </button>
        </div>

        {/* File list */}
        {files.length > 0 && (
          <div className="flex-1 overflow-auto px-5 pb-2">
            <p className="text-xs text-[var(--text-secondary)] mb-2">
              {files.length} file{files.length > 1 ? "s" : ""} ({formatSize(totalSize)})
            </p>
            <div className="space-y-2">
              {files.map((f, i) => (
                <div key={i} className="space-y-1">
                  <div className="flex items-center gap-2 text-sm">
                    {f.status === "done" && <span className="text-green-400 shrink-0">&#10003;</span>}
                    {f.status === "error" && <span className="text-red-400 shrink-0">&#10007;</span>}
                    {f.status === "uploading" && <span className="text-[var(--accent)] shrink-0 animate-spin">&#9696;</span>}
                    {f.status === "pending" && <span className="text-[var(--text-secondary)] shrink-0">&#8226;</span>}
                    <span className="truncate flex-1" title={f.relativePath}>
                      {f.relativePath !== f.file.name ? f.relativePath : f.file.name}
                    </span>
                    <span className="text-[var(--text-secondary)] text-xs shrink-0">
                      {f.status === "uploading"
                        ? `${f.progress}%${f.speed ? ` | ${f.speed}` : ""}`
                        : formatSize(f.file.size)}
                    </span>
                    {f.status === "pending" && !uploading && (
                      <button
                        onClick={() => removeFile(i)}
                        className="text-[var(--text-secondary)] hover:text-red-400 shrink-0"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    )}
                  </div>
                  {/* Progress bar */}
                  {(f.status === "uploading" || f.status === "done") && (
                    <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${f.status === "done" ? "bg-green-400" : "bg-[var(--accent)]"}`}
                        style={{ width: `${f.progress}%` }}
                      />
                    </div>
                  )}
                  {f.error && <p className="text-red-400 text-xs">{f.error}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex justify-between px-5 py-4 border-t border-white/10">
          <div>
            {!uploading && errorCount > 0 && (
              <button
                onClick={handleRetryErrors}
                className="px-3 py-2 text-sm text-[var(--accent)] hover:bg-[var(--accent)]/10 rounded-lg transition-colors"
              >
                Retry failed
              </button>
            )}
          </div>
          <div className="flex gap-2">
            {uploading ? (
              <button
                onClick={handleCancel}
                className="px-4 py-2 text-sm bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg transition-colors"
              >
                Cancel
              </button>
            ) : (
              <button
                onClick={onClose}
                className="px-4 py-2 text-sm bg-[var(--bg-card)] hover:bg-white/10 rounded-lg transition-colors"
              >
                Close
              </button>
            )}
            <button
              onClick={handleUpload}
              disabled={uploading || files.filter((f) => f.status === "pending").length === 0}
              className="px-4 py-2 text-sm bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg transition-colors disabled:opacity-50"
            >
              {uploading ? "Uploading..." : "Upload"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
