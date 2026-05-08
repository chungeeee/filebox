"use client";

import { useState, useEffect } from "react";

interface LargeFile {
  name: string;
  path: string;
  size: number;
  modifiedAt: string;
  extension: string;
}

interface LargeFilesProps {
  onNavigate: (dirPath: string) => void;
  onClose: () => void;
}

function formatSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return (bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0) + " " + units[i];
}

export default function LargeFiles({ onNavigate }: LargeFilesProps) {
  const [files, setFiles] = useState<LargeFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalScanned, setTotalScanned] = useState(0);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/files/large?limit=100");
        if (res.ok) {
          const data = await res.json();
          setFiles(data.files);
          setTotalScanned(data.totalScanned);
        }
      } catch { /* ignore */ }
      finally { setLoading(false); }
    };
    load();
  }, []);

  const totalSize = files.reduce((sum, f) => sum + f.size, 0);

  return (
    <div className="flex-1 overflow-auto p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold">Large files</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            {totalScanned} files scanned | top {files.length} shown | total {formatSize(totalSize)}
          </p>
        </div>
      </div>
      {loading ? (
        <div className="flex items-center justify-center py-20 text-[var(--text-secondary)]">Scanning...</div>
      ) : files.length === 0 ? (
        <div className="flex items-center justify-center py-20 text-[var(--text-secondary)]">No files.</div>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--text-secondary)] border-b border-white/10 sticky top-0 bg-[var(--bg-primary)]">
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Path</th>
              <th className="px-3 py-2 text-right">Size</th>
            </tr>
          </thead>
          <tbody>
            {files.map((f, i) => (
              <tr
                key={f.path}
                className="border-b border-white/5 hover:bg-white/5 cursor-pointer"
                onClick={() => {
                  const dir = f.path.split("/").slice(0, -1).join("/") || "/";
                  onNavigate(dir);
                }}
              >
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--text-secondary)] w-6">{i + 1}</span>
                    {f.name}
                  </div>
                </td>
                <td className="px-3 py-2 text-[var(--text-secondary)] text-xs truncate max-w-[200px]">{f.path}</td>
                <td className="px-3 py-2 text-right font-mono">{formatSize(f.size)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
