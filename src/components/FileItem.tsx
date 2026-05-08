"use client";

import { useRef } from "react";
import { FileEntry } from "./DriveApp";

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".bmp", ".heic", ".heif"]);
const VIDEO_EXTS = new Set([".mp4", ".mkv", ".avi", ".webm", ".mov"]);
const AUDIO_EXTS = new Set([".mp3", ".flac", ".aac", ".ogg", ".wav", ".m4a"]);
const ARCHIVE_EXTS = new Set([".zip", ".rar", ".7z", ".tar", ".gz"]);
const DOC_EXTS = new Set([".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".md"]);
const VIDEO_EXTS_THUMB = new Set([".mp4", ".mkv", ".avi", ".webm", ".mov"]);

function getFileIcon(entry: FileEntry): { icon: string; color: string } {
  if (entry.isDirectory) return { icon: "M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z", color: "text-yellow-400" };
  const ext = entry.extension;
  if (IMAGE_EXTS.has(ext)) return { icon: "M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z", color: "text-green-400" };
  if (VIDEO_EXTS.has(ext)) return { icon: "M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z", color: "text-purple-400" };
  if (AUDIO_EXTS.has(ext)) return { icon: "M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3", color: "text-pink-400" };
  if (ARCHIVE_EXTS.has(ext)) return { icon: "M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4", color: "text-orange-400" };
  if (DOC_EXTS.has(ext)) return { icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z", color: "text-blue-400" };
  return { icon: "M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z", color: "text-gray-400" };
}

interface FileItemProps {
  entry: FileEntry;
  viewMode: "grid" | "list";
  selected: boolean;
  isFavorite: boolean;
  onSelect: (entry: FileEntry, ctrlKey: boolean, shiftKey?: boolean) => void;
  onOpen: (entry: FileEntry) => void;
  onContextMenu: (e: React.MouseEvent, entry: FileEntry) => void;
  onToggleFavorite: (path: string) => void;
  onDragStart?: (entry: FileEntry) => void;
  onDropOnFolder?: (entry: FileEntry) => void;
  onUploadToFolder?: (entry: FileEntry, files: FileList) => void;
  formatSize?: (bytes: number) => string;
  formatDate?: (iso: string) => string;
}

export default function FileItem({
  entry,
  viewMode,
  selected,
  isFavorite,
  onSelect,
  onOpen,
  onContextMenu,
  onToggleFavorite,
  onDragStart,
  onDropOnFolder,
  onUploadToFolder,
  formatSize,
  formatDate,
}: FileItemProps) {
  const { icon, color } = getFileIcon(entry);
  const isImage = IMAGE_EXTS.has(entry.extension);

  // Long press for mobile context menu
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchMoved = useRef(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchMoved.current = false;
    longPressTimer.current = setTimeout(() => {
      if (!touchMoved.current) {
        const touch = e.touches[0];
        onContextMenu({ clientX: touch.clientX, clientY: touch.clientY, preventDefault: () => {} } as any, entry);
      }
    }, 500);
  };

  const handleTouchMove = () => {
    touchMoved.current = true;
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
  };

  const handleTouchEnd = () => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
  };

  const starButton = (
    <button
      onClick={(e) => { e.stopPropagation(); onToggleFavorite(entry.path); }}
      className={`shrink-0 transition-colors ${isFavorite ? "text-yellow-400" : "text-white/15 hover:text-white/40"}`}
      title={isFavorite ? "Unstar" : "Star"}
    >
      <svg className="w-4 h-4" fill={isFavorite ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
      </svg>
    </button>
  );

  if (viewMode === "grid") {
    return (
      <div
        className={`relative flex flex-col items-center gap-1 p-3 rounded-lg cursor-pointer transition-colors select-none group
          ${selected ? "bg-[var(--accent)]/20 ring-1 ring-[var(--accent)]" : "hover:bg-white/5"}`}
        onClick={(e) => onSelect(entry, e.ctrlKey || e.metaKey, e.shiftKey)}
        onDoubleClick={() => onOpen(entry)}
        onContextMenu={(e) => onContextMenu(e, entry)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", entry.path);
          onDragStart?.(entry);
        }}
        onDragOver={(e) => {
          if (entry.isDirectory) { e.preventDefault(); e.currentTarget.classList.add("ring-2", "ring-[var(--accent)]"); }
        }}
        onDragLeave={(e) => { e.currentTarget.classList.remove("ring-2", "ring-[var(--accent)]"); }}
        onDrop={(e) => {
          e.preventDefault();
          e.currentTarget.classList.remove("ring-2", "ring-[var(--accent)]");
          if (!entry.isDirectory) return;
          if (e.dataTransfer.files.length > 0) {
            onUploadToFolder?.(entry, e.dataTransfer.files);
          } else {
            onDropOnFolder?.(entry);
          }
        }}
      >
        <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {starButton}
        </div>
        {isFavorite && (
          <div className="absolute top-1 right-1">
            {starButton}
          </div>
        )}
        {(isImage || VIDEO_EXTS_THUMB.has(entry.extension)) && !entry.isDirectory ? (
          <div className="w-16 h-16 rounded overflow-hidden bg-[var(--bg-card)] flex items-center justify-center">
            <img
              src={`/api/files/preview?path=${encodeURIComponent(entry.path)}&thumb=1`}
              alt={entry.name}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
        ) : (
          <svg className={`w-12 h-12 ${color}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={icon} />
          </svg>
        )}
        <span className="text-xs text-center leading-tight line-clamp-2 w-full break-all">
          {entry.name}
        </span>
      </div>
    );
  }

  // List view
  return (
    <tr
      className={`border-b border-white/5 cursor-pointer transition-colors select-none group
        ${selected ? "bg-[var(--accent)]/20" : "hover:bg-white/5"}`}
      onClick={(e) => onSelect(entry, e.ctrlKey || e.metaKey, e.shiftKey)}
      onDoubleClick={() => onOpen(entry)}
      onContextMenu={(e) => onContextMenu(e, entry)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", entry.path);
        onDragStart?.(entry);
      }}
      onDragOver={(e) => {
        if (entry.isDirectory) { e.preventDefault(); (e.currentTarget as HTMLElement).classList.add("ring-2", "ring-[var(--accent)]"); }
      }}
      onDragLeave={(e) => { (e.currentTarget as HTMLElement).classList.remove("ring-2", "ring-[var(--accent)]"); }}
      onDrop={(e) => {
        e.preventDefault();
        (e.currentTarget as HTMLElement).classList.remove("ring-2", "ring-[var(--accent)]");
        if (entry.isDirectory) onDropOnFolder?.(entry);
      }}
    >
      <td className="py-3 md:py-2 pl-2 w-6">
        <div>
          {starButton}
        </div>
      </td>
      <td className="py-3 md:py-2 pl-1">
        <div className="flex items-center gap-2">
          {(isImage || VIDEO_EXTS_THUMB.has(entry.extension)) && !entry.isDirectory ? (
            <img
              src={`/api/files/preview?path=${encodeURIComponent(entry.path)}&thumb=1`}
              alt=""
              className="w-5 h-5 rounded object-cover shrink-0"
              loading="lazy"
            />
          ) : (
            <svg className={`w-5 h-5 shrink-0 ${color}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={icon} />
            </svg>
          )}
          <span className="break-all">{entry.name}</span>
        </div>
      </td>
      <td className="py-3 md:py-2 text-[var(--text-secondary)] text-xs hidden md:table-cell">
        {entry.isDirectory ? "Folder" : (entry.extension ? entry.extension.slice(1).toUpperCase() : "-")}
      </td>
      <td className="py-3 md:py-2 text-right text-[var(--text-secondary)]">
        {formatSize ? formatSize(entry.size) : ""}
      </td>
      <td className="py-3 md:py-2 text-right text-[var(--text-secondary)] pr-2">
        {formatDate ? formatDate(entry.modifiedAt) : ""}
      </td>
    </tr>
  );
}
