"use client";

import { useState } from "react";
import { FileEntry, SortKey, SortOrder } from "./DriveApp";
import FileItem from "./FileItem";

interface FileListProps {
  entries: FileEntry[];
  viewMode: "grid" | "list";
  selectedPaths: Set<string>;
  favorites: Set<string>;
  onSelect: (entry: FileEntry, ctrlKey: boolean, shiftKey?: boolean) => void;
  onOpen: (entry: FileEntry) => void;
  onContextMenu: (e: React.MouseEvent, entry: FileEntry) => void;
  onToggleFavorite: (path: string) => void;
  sortKey: SortKey;
  sortOrder: SortOrder;
  onSort: (key: SortKey) => void;
  page: number;
  totalPages: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  onDragToFolder: (sourcePaths: string[], destPath: string) => void;
  onUploadToFolder: (destPath: string, files: FileList) => void;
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
  return `${y}-${m}-${day} ${h}:${min}`;
}

function SortIndicator({ active, order }: { active: boolean; order: SortOrder }) {
  if (!active) return null;
  return (
    <span className="ml-1 text-[var(--accent)]">
      {order === "asc" ? "▲" : "▼"}
    </span>
  );
}

export default function FileList({
  entries,
  viewMode,
  selectedPaths,
  favorites,
  onSelect,
  onOpen,
  onContextMenu,
  onToggleFavorite,
  sortKey,
  sortOrder,
  onSort,
  page,
  totalPages,
  totalCount,
  onPageChange,
  onDragToFolder,
  onUploadToFolder,
}: FileListProps) {
  const [dragSourcePath, setDragSourcePath] = useState<string | null>(null);
  if (entries.length === 0 && totalCount === 0) {
    return (
      <div className="text-center text-[var(--text-secondary)] mt-20">
        This folder is empty.
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1">
        {viewMode === "grid" ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7 gap-3">
            {entries.map((entry) => (
              <FileItem
                key={entry.path}
                entry={entry}
                viewMode="grid"
                selected={selectedPaths.has(entry.path)}
                isFavorite={favorites.has(entry.path)}
                onSelect={onSelect}
                onOpen={onOpen}
                onContextMenu={onContextMenu}
                onToggleFavorite={onToggleFavorite}
                onDragStart={(entry) => setDragSourcePath(entry.path)}
                onDropOnFolder={(folder) => {
                  const sources = selectedPaths.has(dragSourcePath || "")
                    ? Array.from(selectedPaths)
                    : dragSourcePath ? [dragSourcePath] : [];
                  if (sources.length > 0 && !sources.includes(folder.path)) {
                    onDragToFolder(sources, folder.path);
                  }
                  setDragSourcePath(null);
                }}
                onUploadToFolder={(folder, files) => onUploadToFolder(folder.path, files)}
              />
            ))}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--text-secondary)] border-b border-white/10">
                <th className="pb-2 pl-2 w-6"></th>
                <th className="pb-2 pl-1 cursor-pointer hover:text-white select-none" onClick={() => onSort("name")}>
                  Name<SortIndicator active={sortKey === "name"} order={sortOrder} />
                </th>
                <th className="pb-2 w-20 cursor-pointer hover:text-white select-none hidden md:table-cell" onClick={() => onSort("extension")}>
                  Type<SortIndicator active={sortKey === "extension"} order={sortOrder} />
                </th>
                <th className="pb-2 w-24 text-right cursor-pointer hover:text-white select-none" onClick={() => onSort("size")}>
                  Size<SortIndicator active={sortKey === "size"} order={sortOrder} />
                </th>
                <th className="pb-2 w-40 text-right cursor-pointer hover:text-white select-none pr-2" onClick={() => onSort("modifiedAt")}>
                  Modified<SortIndicator active={sortKey === "modifiedAt"} order={sortOrder} />
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <FileItem
                  key={entry.path}
                  entry={entry}
                  viewMode="list"
                  selected={selectedPaths.has(entry.path)}
                  isFavorite={favorites.has(entry.path)}
                  onSelect={onSelect}
                  onOpen={onOpen}
                  onContextMenu={onContextMenu}
                  onToggleFavorite={onToggleFavorite}
                  onDragStart={(entry) => setDragSourcePath(entry.path)}
                  onDropOnFolder={(folder) => {
                    const sources = selectedPaths.has(dragSourcePath || "")
                      ? Array.from(selectedPaths)
                      : dragSourcePath ? [dragSourcePath] : [];
                    if (sources.length > 0 && !sources.includes(folder.path)) {
                      onDragToFolder(sources, folder.path);
                    }
                    setDragSourcePath(null);
                  }}
                  formatSize={formatSize}
                  formatDate={formatDate}
                />
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 py-3 mt-2 border-t border-white/5">
          <button
            onClick={() => onPageChange(1)}
            disabled={page <= 1}
            className="px-2 py-1 text-xs rounded hover:bg-white/10 disabled:opacity-30 transition-colors"
          >
            &laquo;
          </button>
          <button
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            className="px-2 py-1 text-xs rounded hover:bg-white/10 disabled:opacity-30 transition-colors"
          >
            &lsaquo;
          </button>
          <span className="text-sm text-[var(--text-secondary)]">
            {page} / {totalPages}
          </span>
          <button
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            className="px-2 py-1 text-xs rounded hover:bg-white/10 disabled:opacity-30 transition-colors"
          >
            &rsaquo;
          </button>
          <button
            onClick={() => onPageChange(totalPages)}
            disabled={page >= totalPages}
            className="px-2 py-1 text-xs rounded hover:bg-white/10 disabled:opacity-30 transition-colors"
          >
            &raquo;
          </button>
          <span className="text-xs text-[var(--text-secondary)] ml-2">
            ({totalCount} items)
          </span>
        </div>
      )}
    </div>
  );
}
