"use client";

import { FileEntry } from "./DriveApp";

interface FileInfoPanelProps {
  entry: FileEntry | null;
  entries: FileEntry[];
  currentPath: string;
  onClose: () => void;
}

function formatSize(bytes: number): string {
  if (bytes === 0) return "-";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return (bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0) + " " + units[i];
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  const sec = String(d.getSeconds()).padStart(2, "0");
  return `${y}-${m}-${day} ${h}:${min}:${sec}`;
}

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".bmp", ".heic", ".heif"]);

function getTypeLabel(entry: FileEntry): string {
  if (entry.isDirectory) return "Folder";
  const ext = entry.extension;
  const map: Record<string, string> = {
    ".jpg": "JPEG image", ".jpeg": "JPEG image", ".png": "PNG image",
    ".gif": "GIF image", ".webp": "WebP image", ".svg": "SVG image",
    ".bmp": "BMP image",
    ".mp4": "MP4 video", ".mkv": "MKV video", ".avi": "AVI video",
    ".webm": "WebM video", ".mov": "MOV video",
    ".mp3": "MP3 audio", ".flac": "FLAC audio", ".aac": "AAC audio",
    ".ogg": "OGG audio", ".wav": "WAV audio", ".m4a": "M4A audio",
    ".pdf": "PDF document", ".txt": "Text", ".md": "Markdown",
    ".json": "JSON", ".xml": "XML", ".html": "HTML",
    ".css": "CSS", ".js": "JavaScript", ".ts": "TypeScript",
    ".zip": "ZIP archive", ".rar": "RAR archive", ".7z": "7Z archive",
  };
  return map[ext] || (ext ? ext.slice(1).toUpperCase() + " file" : "File");
}

export default function FileInfoPanel({ entry, entries, currentPath, onClose }: FileInfoPanelProps) {
  // If no entry selected, show folder summary
  const showFolderInfo = !entry;

  const folderCount = entries.filter((e) => e.isDirectory).length;
  const fileCount = entries.filter((e) => !e.isDirectory).length;
  const totalSize = entries.reduce((sum, e) => sum + e.size, 0);

  return (
    <div className="w-72 bg-[var(--bg-secondary)] border-l border-white/10 flex flex-col shrink-0 overflow-auto">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <h3 className="text-sm font-semibold">Info</h3>
        <button
          onClick={onClose}
          className="p-1 hover:bg-white/10 rounded transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="p-4 space-y-4">
        {showFolderInfo ? (
          <>
            {/* Folder summary */}
            <div className="text-center py-4">
              <svg className="w-16 h-16 mx-auto text-yellow-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
              </svg>
              <p className="text-sm font-medium">{currentPath === "/" ? "Root" : currentPath.split("/").pop()}</p>
            </div>
            <InfoRow label="Path" value={currentPath} />
            <InfoRow label="Folders" value={`${folderCount}`} />
            <InfoRow label="Files" value={`${fileCount}`} />
            <InfoRow label="Total size" value={formatSize(totalSize)} />
          </>
        ) : (
          <>
            {/* File info */}
            <div className="text-center py-4">
              {IMAGE_EXTS.has(entry.extension) && !entry.isDirectory ? (
                <img
                  src={`/api/files/preview?path=${encodeURIComponent(entry.path)}&thumb=1`}
                  alt={entry.name}
                  className="w-32 h-32 mx-auto object-cover rounded-lg mb-2"
                />
              ) : (
                <svg className={`w-16 h-16 mx-auto mb-2 ${entry.isDirectory ? "text-yellow-400" : "text-blue-400"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={
                    entry.isDirectory
                      ? "M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"
                      : "M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                  } />
                </svg>
              )}
              <p className="text-sm font-medium break-all">{entry.name}</p>
            </div>
            <InfoRow label="Type" value={getTypeLabel(entry)} />
            <InfoRow label="Path" value={entry.path} />
            {!entry.isDirectory && <InfoRow label="Size" value={formatSize(entry.size)} />}
            <InfoRow label="Modified" value={formatDate(entry.modifiedAt)} />
            {entry.extension && <InfoRow label="Extension" value={entry.extension} />}
          </>
        )}
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-[var(--text-secondary)] mb-0.5">{label}</dt>
      <dd className="text-sm break-all">{value}</dd>
    </div>
  );
}
