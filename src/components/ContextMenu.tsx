"use client";

import { useEffect, useRef, useState } from "react";
import { FileEntry } from "./DriveApp";

const EDITABLE_EXTS = new Set([
  ".txt", ".log", ".md", ".json", ".xml", ".html", ".css", ".js", ".ts",
  ".tsx", ".jsx", ".py", ".sh", ".yml", ".yaml", ".toml", ".ini", ".cfg",
  ".env", ".conf", ".srt", ".ass", ".smi", ".csv", ".sql",
]);

interface ContextMenuProps {
  x: number;
  y: number;
  entry: FileEntry;
  onDownload: () => void;
  onDelete: () => void;
  onRename: (newName: string) => void;
  onPreview: () => void;
  onShare?: () => void;
  onCompress?: () => void;
  onDecompress?: () => void;
  onEdit?: () => void;
  onInfo?: () => void;
  onClose: () => void;
}

export default function ContextMenu({
  x,
  y,
  entry,
  onDownload,
  onDelete,
  onRename,
  onPreview,
  onShare,
  onCompress,
  onDecompress,
  onEdit,
  onInfo,
  onClose,
}: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState(entry.name);

  // Keep the menu inside the viewport
  const [pos, setPos] = useState({ x, y });
  useEffect(() => {
    if (ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const nx = x + rect.width > window.innerWidth ? x - rect.width : x;
      const ny = y + rect.height > window.innerHeight ? y - rect.height : y;
      setPos({ x: Math.max(0, nx), y: Math.max(0, ny) });
    }
  }, [x, y]);

  const handleRenameSubmit = () => {
    if (newName && newName !== entry.name) {
      onRename(newName);
    }
    onClose();
  };

  if (renaming) {
    return (
      <div
        ref={ref}
        className="fixed z-50 bg-[var(--bg-secondary)] border border-white/10 rounded-lg shadow-xl p-3"
        style={{ left: pos.x, top: pos.y }}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-sm text-[var(--text-secondary)] mb-2">Rename</p>
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleRenameSubmit();
            if (e.key === "Escape") onClose();
          }}
          className="w-56 px-2 py-1 text-sm bg-[var(--bg-card)] rounded border border-white/10 focus:border-[var(--accent)] focus:outline-none"
          autoFocus
        />
        <div className="flex justify-end gap-2 mt-2">
          <button
            onClick={onClose}
            className="px-2 py-1 text-xs bg-[var(--bg-card)] rounded hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            onClick={handleRenameSubmit}
            className="px-2 py-1 text-xs bg-[var(--accent)] rounded hover:bg-[var(--accent-hover)]"
          >
            Rename
          </button>
        </div>
      </div>
    );
  }

  const items = [
    ...(!entry.isDirectory
      ? [
          { label: "Preview", onClick: () => { onPreview(); onClose(); } },
          { label: "Download", onClick: () => { onDownload(); onClose(); } },
        ]
      : []),
    ...(!entry.isDirectory && EDITABLE_EXTS.has(entry.extension)
      ? [{ label: "Edit", onClick: () => { onEdit?.(); onClose(); } }]
      : []),
    { label: "Rename", onClick: () => setRenaming(true) },
    ...(!entry.isDirectory ? [{ label: "Share link", onClick: () => { onShare?.(); onClose(); } }] : []),
    { label: "Compress", onClick: () => { onCompress?.(); onClose(); } },
    ...(entry.extension === ".zip" ? [{ label: "Extract", onClick: () => { onDecompress?.(); onClose(); } }] : []),
    { label: "Info", onClick: () => { onInfo?.(); onClose(); } },
    { label: "Delete", onClick: () => { onDelete(); onClose(); }, danger: true },
  ];

  return (
    <div
      ref={ref}
      className="fixed z-50 bg-[var(--bg-secondary)] border border-white/10 rounded-lg shadow-xl py-1 min-w-36"
      style={{ left: pos.x, top: pos.y }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-3 py-1.5 text-xs text-[var(--text-secondary)] border-b border-white/10 truncate max-w-48">
        {entry.name}
      </div>
      {items.map((item) => (
        <button
          key={item.label}
          onClick={item.onClick}
          className={`w-full text-left px-3 py-1.5 text-sm transition-colors
            ${"danger" in item && item.danger
              ? "text-red-400 hover:bg-red-400/10"
              : "hover:bg-white/10"}`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
