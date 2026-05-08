"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Header from "./Header";
import Breadcrumb from "./Breadcrumb";
import FileList from "./FileList";
import ContextMenu from "./ContextMenu";
import UploadModal from "./UploadModal";
import PreviewModal from "./PreviewModal";
import LoadingOverlay from "./LoadingOverlay";
import FileInfoPanel from "./FileInfoPanel";
import TextEditor from "./TextEditor";
import ShortcutsHelp from "./ShortcutsHelp";
import Sidebar, { SidebarView } from "./Sidebar";

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modifiedAt: string;
  extension: string;
}

export interface TrashEntry {
  id: string;
  name: string;
  originalPath: string;
  deletedAt: string;
  size: number;
  isDirectory: boolean;
}

export type SortKey = "name" | "size" | "modifiedAt" | "extension";
export type SortOrder = "asc" | "desc";

const PAGE_SIZE = 100;
const RECENT_MAX = 30;
const LS_FAVORITES = "drive-favorites";
const LS_RECENTS = "drive-recents";

const EDITABLE_EXTS = new Set([
  ".txt", ".log", ".md", ".json", ".xml", ".html", ".css", ".js", ".ts",
  ".tsx", ".jsx", ".py", ".sh", ".yml", ".yaml", ".toml", ".ini", ".cfg",
  ".env", ".conf", ".srt", ".ass", ".smi", ".csv", ".sql",
]);

function loadFavorites(): Set<string> {
  try {
    const raw = localStorage.getItem(LS_FAVORITES);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch { return new Set(); }
}

function saveFavorites(favs: Set<string>) {
  localStorage.setItem(LS_FAVORITES, JSON.stringify([...favs]));
}

interface RecentItem {
  path: string;
  name: string;
  extension: string;
  time: number;
}

function loadRecents(): RecentItem[] {
  try {
    const raw = localStorage.getItem(LS_RECENTS);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveRecents(items: RecentItem[]) {
  localStorage.setItem(LS_RECENTS, JSON.stringify(items.slice(0, RECENT_MAX)));
}

export default function DriveApp({ nickname }: { nickname: string }) {
  const [currentPath, setCurrentPath] = useState("/");
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [filteredEntries, setFilteredEntries] = useState<FileEntry[]>([]);
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Sorting
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");

  // History
  const [history, setHistory] = useState<string[]>(["/"]);
  const [historyIndex, setHistoryIndex] = useState(0);

  // Drag and drop
  const [dragOver, setDragOver] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);

  // Modals
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [previewEntry, setPreviewEntry] = useState<FileEntry | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number; y: number; entry: FileEntry;
  } | null>(null);

  // Move / copy
  const [clipboardMode, setClipboardMode] = useState<"move" | "copy" | null>(null);
  const [clipboardPaths, setClipboardPaths] = useState<string[]>([]);

  // Pagination
  const [page, setPage] = useState(1);

  // Favorites
  const [favorites, setFavorites] = useState<Set<string>>(new Set());

  // Recent files
  const [recents, setRecents] = useState<RecentItem[]>([]);

  // Trash
  const [trashEntries, setTrashEntries] = useState<TrashEntry[]>([]);

  // Info panel
  const [showInfoPanel, setShowInfoPanel] = useState(false);

  // Sidebar
  const [activeView, setActiveView] = useState<SidebarView>("drive");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);

  // Open the sidebar by default on desktop
  useEffect(() => {
    if (window.innerWidth >= 768) setSidebarCollapsed(false);
  }, []);
  const [mediaEntries, setMediaEntries] = useState<FileEntry[]>([]);

  // Sharing
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  // Storage usage
  const [storageInfo, setStorageInfo] = useState<{ total: number; used: number; available: number } | null>(null);

  // Editor
  const [editEntry, setEditEntry] = useState<FileEntry | null>(null);

  // Shortcuts help
  const [showShortcuts, setShowShortcuts] = useState(false);

  // Global search
  const [globalSearchQuery, setGlobalSearchQuery] = useState("");
  const [globalSearchResults, setGlobalSearchResults] = useState<FileEntry[]>([]);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [globalSearchLoading, setGlobalSearchLoading] = useState(false);

  // Load from localStorage
  useEffect(() => {
    setFavorites(loadFavorites());
    setRecents(loadRecents());
  }, []);

  const fetchEntries = useCallback(async (path: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/files?path=${encodeURIComponent(path)}`);
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to load files.");
        return;
      }
      const data = await res.json();
      setEntries(data.entries);
      setCurrentPath(data.currentPath);
    } catch {
      setError("Failed to reach the server.");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchTrash = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/files/trash");
      if (res.ok) {
        const data = await res.json();
        setTrashEntries(data.entries);
      }
    } catch {
      setError("Failed to load the trash.");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStorage = useCallback(async () => {
    try {
      const res = await fetch("/api/files/storage");
      if (res.ok) {
        const data = await res.json();
        setStorageInfo(data);
      }
    } catch { /* ignore */ }
  }, []);

  const fetchFavorites = useCallback(async () => {
    if (favorites.size === 0) {
      setMediaEntries([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/files/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paths: Array.from(favorites) }),
      });
      if (res.ok) {
        const data = await res.json();
        setMediaEntries(data.entries);
      }
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [favorites]);

  // Sidebar view change handler
  const handleViewChange = useCallback((view: SidebarView) => {
    setActiveView(view);
    setSelectedPaths(new Set());
    setSearchQuery("");
    setContextMenu(null);
    setPage(1);

    if (view === "trash") fetchTrash();
    else if (view === "favorites") fetchFavorites();
    else if (view === "drive") fetchEntries(currentPath);
  }, [fetchTrash, fetchFavorites, fetchEntries, currentPath]);

  const handleGlobalSearch = useCallback(async (query: string) => {
    if (query.length < 2) {
      setGlobalSearchResults([]);
      return;
    }
    setGlobalSearchLoading(true);
    try {
      const res = await fetch(`/api/files/search?q=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        setGlobalSearchResults(data.results);
      }
    } catch { /* ignore */ }
    finally { setGlobalSearchLoading(false); }
  }, []);

  const handleEdit = useCallback((entry: FileEntry) => {
    if (EDITABLE_EXTS.has(entry.extension)) {
      setEditEntry(entry);
    }
  }, []);

  useEffect(() => {
    fetchEntries("/");
    fetchStorage();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Filter + sort (drive + favorites views share this)
  const isFavoritesView = activeView === "favorites";
  const sourceEntries = isFavoritesView ? mediaEntries : entries;

  useEffect(() => {
    let result = [...sourceEntries];

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((e) => e.name.toLowerCase().includes(q));
    }

    // Sort
    result.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      let cmp = 0;
      switch (sortKey) {
        case "name": cmp = a.name.localeCompare(b.name); break;
        case "size": cmp = a.size - b.size; break;
        case "modifiedAt": cmp = new Date(a.modifiedAt).getTime() - new Date(b.modifiedAt).getTime(); break;
        case "extension": cmp = a.extension.localeCompare(b.extension) || a.name.localeCompare(b.name); break;
      }
      return sortOrder === "asc" ? cmp : -cmp;
    });

    setFilteredEntries(result);
    setPage(1);
  }, [sourceEntries, searchQuery, sortKey, sortOrder, activeView, favorites]);

  // Infinite scroll: show page * PAGE_SIZE entries
  const visibleCount = page * PAGE_SIZE;
  const visibleEntries = filteredEntries.slice(0, visibleCount);
  const hasMore = visibleCount < filteredEntries.length;

  const navigateTo = useCallback(
    (path: string, addToHistory = true) => {
      setSelectedPaths(new Set());
      setSearchQuery("");
      setContextMenu(null);
      setActiveView("drive");

      if (addToHistory) {
        setHistory((prev) => {
          const newHistory = prev.slice(0, historyIndex + 1);
          newHistory.push(path);
          return newHistory;
        });
        setHistoryIndex((prev) => prev + 1);
      }

      fetchEntries(path);
    },
    [fetchEntries, historyIndex]
  );

  const canGoBack = historyIndex > 0;
  const canGoForward = historyIndex < history.length - 1;

  const goBack = useCallback(() => {
    if (!canGoBack) return;
    const newIndex = historyIndex - 1;
    setHistoryIndex(newIndex);
    setSelectedPaths(new Set());
    setSearchQuery("");
    setContextMenu(null);
    setActiveView("drive");
    fetchEntries(history[newIndex]);
  }, [canGoBack, historyIndex, history, fetchEntries]);

  const goForward = useCallback(() => {
    if (!canGoForward) return;
    const newIndex = historyIndex + 1;
    setHistoryIndex(newIndex);
    setSelectedPaths(new Set());
    setSearchQuery("");
    setContextMenu(null);
    setActiveView("drive");
    fetchEntries(history[newIndex]);
  }, [canGoForward, historyIndex, history, fetchEntries]);

  const lastSelectedIndex = useRef<number>(-1);

  const handleSelect = useCallback((entry: FileEntry, ctrlKey: boolean, shiftKey?: boolean) => {
    const currentIndex = visibleEntries.findIndex((e) => e.path === entry.path);

    if (shiftKey && lastSelectedIndex.current >= 0) {
      // Shift+click: range select
      const start = Math.min(lastSelectedIndex.current, currentIndex);
      const end = Math.max(lastSelectedIndex.current, currentIndex);
      setSelectedPaths((prev) => {
        const next = new Set(ctrlKey ? prev : []);
        for (let i = start; i <= end; i++) {
          next.add(visibleEntries[i].path);
        }
        return next;
      });
    } else {
      setSelectedPaths((prev) => {
        const next = new Set(ctrlKey ? prev : []);
        if (next.has(entry.path)) { next.delete(entry.path); } else { next.add(entry.path); }
        return next;
      });
      lastSelectedIndex.current = currentIndex;
    }
  }, [visibleEntries]);

  const handleOpen = useCallback((entry: FileEntry) => {
    if (entry.isDirectory) {
      navigateTo(entry.path);
    } else {
      // Add to recent files
      setRecents((prev) => {
        const filtered = prev.filter((r) => r.path !== entry.path);
        const updated = [{ path: entry.path, name: entry.name, extension: entry.extension, time: Date.now() }, ...filtered].slice(0, RECENT_MAX);
        saveRecents(updated);
        return updated;
      });
      setPreviewEntry(entry);
    }
  }, [navigateTo]);

  const handleDelete = useCallback(async (paths: string[]) => {
    if (!confirm(`Move ${paths.length} item${paths.length > 1 ? "s" : ""} to the trash?`)) return;
    setLoading(true);
    setLoadingMessage("Deleting...");
    try {
      const res = await fetch("/api/files/delete", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paths }),
      });
      if (res.ok) {
        setSelectedPaths(new Set());
        await fetchEntries(currentPath);
      }
    } finally {
      setLoading(false);
      setLoadingMessage("");
    }
  }, [currentPath, fetchEntries]);

  const handleRename = useCallback(async (filePath: string, newName: string) => {
    const res = await fetch("/api/files/rename", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: filePath, newName }),
    });
    if (res.ok) {
      await fetchEntries(currentPath);
    } else {
      const data = await res.json();
      alert(data.error || "Rename failed.");
    }
  }, [currentPath, fetchEntries]);

  const handleNewFolder = useCallback(async () => {
    const name = prompt("New folder name:");
    if (!name) return;
    const newPath = currentPath === "/" ? `/${name}` : `${currentPath}/${name}`;
    const res = await fetch("/api/files/mkdir", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: newPath }),
    });
    if (res.ok) {
      await fetchEntries(currentPath);
    } else {
      const data = await res.json();
      alert(data.error || "Failed to create folder.");
    }
  }, [currentPath, fetchEntries]);

  const handleDownload = useCallback(async (paths: string[]) => {
    if (!confirm(`Download ${paths.length} item${paths.length > 1 ? "s" : ""}?`)) return;
    if (paths.length === 1) {
      const entry = entries.find((e) => e.path === paths[0]);
      if (entry && !entry.isDirectory) {
        const a = document.createElement("a");
        a.href = `/api/files/download?path=${encodeURIComponent(paths[0])}`;
        a.download = entry.name;
        a.click();
        return;
      }
    }
    setLoading(true);
    setLoadingMessage("Building ZIP...");
    try {
      const res = await fetch("/api/files/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paths }),
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `drive_${paths.length}.zip`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const data = await res.json();
        alert(data.error || "Download failed.");
      }
    } finally {
      setLoading(false);
      setLoadingMessage("");
    }
  }, [entries]);

  const handleStartClipboard = useCallback((mode: "move" | "copy") => {
    const paths = Array.from(selectedPaths);
    if (paths.length === 0) return;
    setClipboardPaths(paths);
    setClipboardMode(mode);
  }, [selectedPaths]);

  const handlePaste = useCallback(async () => {
    if (!clipboardMode || clipboardPaths.length === 0) return;
    const endpoint = clipboardMode === "move" ? "/api/files/move" : "/api/files/copy";
    const label = clipboardMode === "move" ? "Move" : "Copy";
    if (!confirm(`${label} ${clipboardPaths.length} item${clipboardPaths.length > 1 ? "s" : ""}?`)) return;
    setLoading(true);
    setLoadingMessage(`${label}...`);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sources: clipboardPaths, destination: currentPath }),
      });
      if (res.ok) {
        setClipboardMode(null);
        setClipboardPaths([]);
        setSelectedPaths(new Set());
        await fetchEntries(currentPath);
      } else {
        const data = await res.json();
        alert(data.error || `${label} failed.`);
      }
    } finally {
      setLoading(false);
      setLoadingMessage("");
    }
  }, [clipboardMode, clipboardPaths, currentPath, fetchEntries]);

  const handleCancelClipboard = useCallback(() => {
    setClipboardMode(null);
    setClipboardPaths([]);
  }, []);

  const handleSort = useCallback((key: SortKey) => {
    setSortKey((prev) => {
      if (prev === key) {
        setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
        return prev;
      }
      setSortOrder("asc");
      return key;
    });
  }, []);

  // Toggle favorite
  const handleToggleFavorite = useCallback((path: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(path)) { next.delete(path); } else { next.add(path); }
      saveFavorites(next);
      return next;
    });
  }, []);

  const handleShare = useCallback(async (filePath: string, hours: number = 24) => {
    try {
      const res = await fetch("/api/files/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filePath, hours }),
      });
      if (res.ok) {
        const data = await res.json();
        const url = `${window.location.origin}/api/files/share?token=${data.token}`;
        setShareUrl(url);
        // Copy to clipboard
        try { await navigator.clipboard.writeText(url); } catch { /* ignore */ }
      }
    } catch {
      alert("Failed to create share link.");
    }
  }, []);

  const handleCompress = useCallback(async (paths: string[]) => {
    if (!confirm(`Compress ${paths.length} item${paths.length > 1 ? "s" : ""}?`)) return;
    setLoading(true);
    setLoadingMessage("Compressing...");
    try {
      const res = await fetch("/api/files/zip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "compress", paths }),
      });
      if (res.ok) {
        setSelectedPaths(new Set());
        await fetchEntries(currentPath);
      } else {
        const data = await res.json();
        alert(data.error || "Compression failed.");
      }
    } finally {
      setLoading(false);
      setLoadingMessage("");
    }
  }, [currentPath, fetchEntries]);

  const handleDecompress = useCallback(async (filePath: string) => {
    if (!confirm("Extract this archive?")) return;
    setLoading(true);
    setLoadingMessage("Extracting...");
    try {
      const res = await fetch("/api/files/zip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "decompress", paths: [filePath] }),
      });
      if (res.ok) {
        await fetchEntries(currentPath);
      } else {
        const data = await res.json();
        alert(data.error || "Extraction failed.");
      }
    } finally {
      setLoading(false);
      setLoadingMessage("");
    }
  }, [currentPath, fetchEntries]);

  const handleDragToFolder = useCallback(async (sourcePaths: string[], destFolderPath: string) => {
    if (!confirm(`Move ${sourcePaths.length} item${sourcePaths.length > 1 ? "s" : ""}?`)) return;
    setLoading(true);
    setLoadingMessage("Moving...");
    try {
      const res = await fetch("/api/files/move", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sources: sourcePaths, destination: destFolderPath }),
      });
      if (res.ok) {
        setSelectedPaths(new Set());
        await fetchEntries(currentPath);
      } else {
        const data = await res.json();
        alert(data.error || "Move failed.");
      }
    } finally {
      setLoading(false);
      setLoadingMessage("");
    }
  }, [currentPath, fetchEntries]);

  // Upload external files into a specific folder
  const handleUploadToFolder = useCallback(async (destPath: string, fileList: FileList) => {
    setLoading(true);
    setLoadingMessage("Uploading...");
    const formData = new FormData();
    for (let i = 0; i < fileList.length; i++) {
      formData.append("files", fileList[i]);
    }
    try {
      const res = await fetch(`/api/files/upload?path=${encodeURIComponent(destPath)}`, {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        await fetchEntries(currentPath);
      } else {
        const data = await res.json();
        alert(data.error || "Upload failed.");
      }
    } finally {
      setLoading(false);
      setLoadingMessage("");
    }
  }, [currentPath, fetchEntries]);

  // Restore from trash
  const handleTrashRestore = useCallback(async (ids: string[]) => {
    if (!confirm(`Restore ${ids.length} item${ids.length > 1 ? "s" : ""}?`)) return;
    setLoading(true);
    setLoadingMessage("Restoring...");
    try {
      const res = await fetch("/api/files/trash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      if (res.ok) {
        await fetchTrash();
      }
    } finally {
      setLoading(false);
      setLoadingMessage("");
    }
  }, [fetchTrash]);

  // Empty trash
  const handleTrashEmpty = useCallback(async () => {
    if (!confirm("Empty the trash? Items will be permanently deleted.")) return;
    setLoading(true);
    setLoadingMessage("Emptying trash...");
    try {
      const res = await fetch("/api/files/trash", { method: "DELETE" });
      if (res.ok) {
        setTrashEntries([]);
      }
    } finally {
      setLoading(false);
      setLoadingMessage("");
    }
  }, []);

  // Permanent delete from trash
  const [selectedTrashIds, setSelectedTrashIds] = useState<Set<string>>(new Set());
  const [trashContextMenu, setTrashContextMenu] = useState<{ x: number; y: number; id: string } | null>(null);

  const handleTrashPermanentDelete = useCallback(async (ids: string[]) => {
    if (!confirm(`Permanently delete ${ids.length} item${ids.length > 1 ? "s" : ""}? This cannot be undone.`)) return;
    setLoading(true);
    setLoadingMessage("Deleting permanently...");
    try {
      // Delete each item's actual file
      for (const id of ids) {
        await fetch("/api/files/delete", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paths: [`/.drive-trash/${id}`], permanent: true }),
        });
        // Delete metadata file as well
        await fetch("/api/files/delete", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paths: [`/.drive-trash/${id}.meta.json`], permanent: true }),
        });
      }
      setSelectedTrashIds(new Set());
      await fetchTrash();
    } finally {
      setLoading(false);
      setLoadingMessage("");
    }
  }, [fetchTrash]);

  // Drag-and-drop upload
  const handleDropUpload = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = e.dataTransfer.files;
    if (files.length === 0) return;
    setLoading(true);
    setLoadingMessage("Uploading...");
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) { formData.append("files", files[i]); }
    try {
      const res = await fetch(`/api/files/upload?path=${encodeURIComponent(currentPath)}`, { method: "POST", body: formData });
      if (res.ok) { await fetchEntries(currentPath); }
      else { const data = await res.json(); alert(data.error || "Upload failed."); }
    } finally {
      setLoading(false);
      setLoadingMessage("");
    }
  }, [currentPath, fetchEntries]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.key === "Delete" && selectedPaths.size > 0) {
        handleDelete(Array.from(selectedPaths));
      }
      if (e.key === "Escape") {
        setSelectedPaths(new Set());
        setContextMenu(null);
        if (clipboardMode) handleCancelClipboard();
      }
      if (e.key === "a" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setSelectedPaths(new Set(visibleEntries.map((e) => e.path)));
      }
      if (e.altKey && e.key === "ArrowLeft") { e.preventDefault(); goBack(); }
      if (e.altKey && e.key === "ArrowRight") { e.preventDefault(); goForward(); }
      if (e.key === "Backspace" && currentPath !== "/" && activeView === "drive") {
        const parent = currentPath.split("/").slice(0, -1).join("/") || "/";
        navigateTo(parent);
      }
      // Toggle info panel with 'i'
      if (e.key === "i" && !e.ctrlKey && !e.metaKey) {
        setShowInfoPanel((prev) => !prev);
      }
      // Toggle shortcuts help with '?'
      if (e.key === "?" || (e.shiftKey && e.key === "/")) {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
      }
      // Focus search with '/'
      if (e.key === "/" && !e.shiftKey) {
        e.preventDefault();
        const searchInput = document.querySelector('input[placeholder="Search..."]') as HTMLInputElement;
        if (searchInput) searchInput.focus();
      }
      // Open selected with Enter
      if (e.key === "Enter" && selectedPaths.size === 1) {
        const selectedPath = Array.from(selectedPaths)[0];
        const entry = visibleEntries.find((e) => e.path === selectedPath);
        if (entry) handleOpen(entry);
      }
      // Arrow up/down to navigate files
      if (e.key === "ArrowDown" && !e.altKey) {
        e.preventDefault();
        const currentIdx = selectedPaths.size === 1
          ? visibleEntries.findIndex((ent) => selectedPaths.has(ent.path))
          : -1;
        const nextIdx = Math.min(currentIdx + 1, visibleEntries.length - 1);
        if (nextIdx >= 0) {
          setSelectedPaths(new Set([visibleEntries[nextIdx].path]));
          lastSelectedIndex.current = nextIdx;
        }
      }
      if (e.key === "ArrowUp" && !e.altKey) {
        e.preventDefault();
        const currentIdx = selectedPaths.size === 1
          ? visibleEntries.findIndex((ent) => selectedPaths.has(ent.path))
          : visibleEntries.length;
        const prevIdx = Math.max(currentIdx - 1, 0);
        if (prevIdx >= 0) {
          setSelectedPaths(new Set([visibleEntries[prevIdx].path]));
          lastSelectedIndex.current = prevIdx;
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedPaths, visibleEntries, clipboardMode, currentPath, activeView, handleDelete, handleCancelClipboard, goBack, goForward, navigateTo, handleOpen]);

  // Close context menu on outside click
  useEffect(() => {
    const handleClick = () => setContextMenu(null);
    window.addEventListener("click", handleClick);
    return () => window.removeEventListener("click", handleClick);
  }, []);

  // Selected file (for the info panel)
  const selectedEntry = selectedPaths.size === 1
    ? entries.find((e) => selectedPaths.has(e.path)) || null
    : null;

  // Trash view
  const renderTrashView = () => (
    <div className="flex-1 overflow-auto p-4" onClick={() => setTrashContextMenu(null)}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Trash ({trashEntries.length})</h2>
        <div className="flex items-center gap-2">
          {selectedTrashIds.size > 0 && (
            <>
              <span className="text-sm text-[var(--text-secondary)]">{selectedTrashIds.size} selected</span>
              <button
                onClick={() => handleTrashRestore(Array.from(selectedTrashIds))}
                className="px-3 py-1.5 text-sm bg-[var(--accent)]/20 text-[var(--accent)] hover:bg-[var(--accent)]/30 rounded-lg transition-colors"
              >
                Restore
              </button>
              <button
                onClick={() => handleTrashPermanentDelete(Array.from(selectedTrashIds))}
                className="px-3 py-1.5 text-sm bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg transition-colors"
              >
                Delete permanently
              </button>
            </>
          )}
          {trashEntries.length > 0 && (
            <button
              onClick={handleTrashEmpty}
              className="px-3 py-1.5 text-sm bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg transition-colors"
            >
              Empty trash
            </button>
          )}
        </div>
      </div>
      {trashEntries.length === 0 ? (
        <p className="text-center text-[var(--text-secondary)] mt-20">The trash is empty.</p>
      ) : (
        <>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--text-secondary)] border-b border-white/10">
                <th className="pb-2 w-8 pl-2">
                  <input
                    type="checkbox"
                    checked={selectedTrashIds.size === trashEntries.length && trashEntries.length > 0}
                    onChange={(e) => {
                      if (e.target.checked) setSelectedTrashIds(new Set(trashEntries.map((t) => t.id)));
                      else setSelectedTrashIds(new Set());
                    }}
                    className="accent-[var(--accent)]"
                  />
                </th>
                <th className="pb-2">Name</th>
                <th className="pb-2 hidden md:table-cell">Original location</th>
                <th className="pb-2 text-right">Deleted</th>
              </tr>
            </thead>
            <tbody>
              {trashEntries.map((t) => (
                <tr
                  key={t.id}
                  className={`border-b border-white/5 cursor-pointer transition-colors ${selectedTrashIds.has(t.id) ? "bg-[var(--accent)]/20" : "hover:bg-white/5"}`}
                  onClick={() => {
                    setSelectedTrashIds((prev) => {
                      const next = new Set(prev);
                      if (next.has(t.id)) next.delete(t.id); else next.add(t.id);
                      return next;
                    });
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setTrashContextMenu({ x: e.clientX, y: e.clientY, id: t.id });
                  }}
                  onTouchStart={(e) => {
                    const timer = setTimeout(() => {
                      const touch = e.touches[0];
                      setTrashContextMenu({ x: touch.clientX, y: touch.clientY, id: t.id });
                    }, 500);
                    const clear = () => clearTimeout(timer);
                    e.currentTarget.addEventListener("touchmove", clear, { once: true });
                    e.currentTarget.addEventListener("touchend", clear, { once: true });
                  }}
                >
                  <td className="py-2 pl-2">
                    <input
                      type="checkbox"
                      checked={selectedTrashIds.has(t.id)}
                      onChange={() => {}}
                      className="accent-[var(--accent)]"
                    />
                  </td>
                  <td className="py-2">
                    <div className="flex items-center gap-2">
                      <svg className={`w-4 h-4 shrink-0 ${t.isDirectory ? "text-yellow-400" : "text-gray-400"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={
                          t.isDirectory
                            ? "M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"
                            : "M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                        } />
                      </svg>
                      {t.name}
                    </div>
                  </td>
                  <td className="py-2 text-[var(--text-secondary)] hidden md:table-cell">{t.originalPath}</td>
                  <td className="py-2 text-right text-[var(--text-secondary)] text-xs">
                    {new Date(t.deletedAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Trash context menu */}
          {trashContextMenu && (
            <div
              className="fixed z-50 bg-[var(--bg-secondary)] border border-white/10 rounded-lg shadow-xl py-1 min-w-36"
              style={{ left: trashContextMenu.x, top: trashContextMenu.y }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => { handleTrashRestore([trashContextMenu.id]); setTrashContextMenu(null); }}
                className="w-full text-left px-3 py-1.5 text-sm hover:bg-white/10"
              >
                Restore
              </button>
              <button
                onClick={() => { handleTrashPermanentDelete([trashContextMenu.id]); setTrashContextMenu(null); }}
                className="w-full text-left px-3 py-1.5 text-sm text-red-400 hover:bg-red-400/10"
              >
                Delete permanently
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );

  // Recent files view
  const renderRecentView = () => (
    <div className="flex-1 overflow-auto p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Recent ({recents.length})</h2>
        {recents.length > 0 && (
          <button
            onClick={() => { setRecents([]); saveRecents([]); }}
            className="px-3 py-1.5 text-sm bg-[var(--bg-card)] hover:bg-white/10 rounded-lg transition-colors"
          >
            Clear history
          </button>
        )}
      </div>
      {recents.length === 0 ? (
        <p className="text-center text-[var(--text-secondary)] mt-20">No recent files.</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--text-secondary)] border-b border-white/10">
              <th className="pb-2">Name</th>
              <th className="pb-2">Path</th>
              <th className="pb-2 text-right">Opened</th>
            </tr>
          </thead>
          <tbody>
            {recents.map((r, i) => (
              <tr
                key={`${r.path}-${i}`}
                className="border-b border-white/5 hover:bg-white/5 cursor-pointer"
                onClick={() => {
                  // Navigate to the containing folder
                  const dir = r.path.split("/").slice(0, -1).join("/") || "/";
                  navigateTo(dir);
                }}
                onDoubleClick={() => {
                  setPreviewEntry({
                    name: r.name,
                    path: r.path,
                    isDirectory: false,
                    size: 0,
                    modifiedAt: new Date(r.time).toISOString(),
                    extension: r.extension,
                  });
                }}
              >
                <td className="py-2">{r.name}</td>
                <td className="py-2 text-[var(--text-secondary)]">{r.path}</td>
                <td className="py-2 text-right text-[var(--text-secondary)]">
                  {new Date(r.time).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  // View titles
  const viewTitles: Record<string, string> = {
    drive: "My Drive", recent: "Recent", favorites: "Starred", trash: "Trash",
  };

  return (
    <div className="flex flex-col h-screen">
      <Header
        nickname={nickname}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onUpload={() => setUploadModalOpen(true)}
        onNewFolder={handleNewFolder}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCount={selectedPaths.size}
        onDeleteSelected={() => handleDelete(Array.from(selectedPaths))}
        onDownloadSelected={() => handleDownload(Array.from(selectedPaths))}
        onMoveSelected={() => handleStartClipboard("move")}
        onCopySelected={() => handleStartClipboard("copy")}
        clipboardMode={clipboardMode}
        onPaste={handlePaste}
        onCancelClipboard={handleCancelClipboard}
        clipboardCount={clipboardPaths.length}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        onGoBack={goBack}
        onGoForward={goForward}
        showTrash={activeView === "trash"}
        onToggleTrash={() => handleViewChange(activeView === "trash" ? "drive" : "trash")}
        showFavoritesOnly={activeView === "favorites"}
        onToggleFavorites={() => handleViewChange(activeView === "favorites" ? "drive" : "favorites")}
        showRecent={activeView === "recent"}
        onToggleRecent={() => handleViewChange(activeView === "recent" ? "drive" : "recent")}
        showInfoPanel={showInfoPanel}
        onToggleInfoPanel={() => setShowInfoPanel((prev) => !prev)}
        onCompressSelected={() => handleCompress(Array.from(selectedPaths))}
        onGlobalSearch={() => setShowGlobalSearch(true)}
        onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
        onGoHome={() => { handleViewChange("drive"); navigateTo("/"); }}
        onShareSelected={() => {
          const paths = Array.from(selectedPaths);
          if (paths.length === 1) {
            const entry = entries.find((e) => e.path === paths[0]);
            if (entry && !entry.isDirectory) handleShare(paths[0]);
          }
        }}
      />

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <Sidebar
          activeView={activeView}
          onViewChange={handleViewChange}
          storageInfo={storageInfo}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        />

        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Breadcrumb: only in file browse and favorites views */}
          {(activeView === "drive" || activeView === "favorites") && (
            <Breadcrumb currentPath={currentPath} onNavigate={navigateTo} />
          )}

          <div className="flex flex-1 overflow-hidden">
            {/* Main content */}
            {activeView === "trash" ? (
              renderTrashView()
            ) : activeView === "recent" ? (
              renderRecentView()
            ) : (
              <div
                ref={dropRef}
                className={`flex-1 overflow-auto p-4 transition-colors ${dragOver ? "bg-[var(--accent)]/10 ring-2 ring-inset ring-[var(--accent)]" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer.types.includes("Files")) setDragOver(true);
                }}
                onDragLeave={(e) => {
                  if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDragOver(false);
                  }
                }}
                onDrop={handleDropUpload}
                onClick={(e) => { if (e.target === e.currentTarget) setSelectedPaths(new Set()); }}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  if (hasMore && el.scrollTop + el.clientHeight >= el.scrollHeight - 200) {
                    setPage((p) => p + 1);
                  }
                }}
              >
                {dragOver && (
                  <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-3 p-10 rounded-2xl border-2 border-dashed border-[var(--accent)] bg-[var(--bg-secondary)]/90">
                      <svg className="w-16 h-16 text-[var(--accent)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                      </svg>
                      <p className="text-xl font-semibold text-[var(--accent)]">Drop here to upload</p>
                      <p className="text-sm text-[var(--text-secondary)]">Files or folders</p>
                    </div>
                  </div>
                )}
                {error ? (
                  <div className="text-center text-red-400 mt-20">{error}</div>
                ) : (
                  <>
                    <FileList
                      entries={visibleEntries}
                      viewMode={viewMode}
                      selectedPaths={selectedPaths}
                      favorites={favorites}
                      onSelect={handleSelect}
                      onOpen={handleOpen}
                      onContextMenu={(e, entry) => {
                        e.preventDefault();
                        setContextMenu({ x: e.clientX, y: e.clientY, entry });
                      }}
                      onToggleFavorite={handleToggleFavorite}
                      sortKey={sortKey}
                      sortOrder={sortOrder}
                      onSort={handleSort}
                      page={page}
                      totalPages={0}
                      totalCount={filteredEntries.length}
                      onPageChange={() => {}}
                      onDragToFolder={handleDragToFolder}
                      onUploadToFolder={handleUploadToFolder}
                    />
                    {hasMore && (
                      <div className="text-center py-4 text-[var(--text-secondary)] text-sm">Scroll to load more...</div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Info panel */}
            {showInfoPanel && (
              <FileInfoPanel
                entry={selectedEntry}
                entries={entries}
                currentPath={currentPath}
                onClose={() => setShowInfoPanel(false)}
              />
            )}
          </div>
        </div>
      </div>

      {/* Status bar (desktop) */}
      <div className="hidden md:flex items-center px-4 py-1 bg-[var(--bg-secondary)] border-t border-white/5 text-xs text-[var(--text-secondary)] gap-4">
        <span>{currentPath}</span>
        <span>{filteredEntries.length} item{filteredEntries.length !== 1 ? "s" : ""}</span>
        {selectedPaths.size > 0 && <span>{selectedPaths.size} selected</span>}
        {activeView !== "drive" && <span className="text-[var(--accent)]">{viewTitles[activeView] || activeView}</span>}
      </div>

      {/* Mobile bottom action bar */}
      {selectedPaths.size > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-30 md:hidden bg-[var(--bg-secondary)] border-t border-white/10 px-4 py-3 flex items-center justify-around">
          <button onClick={() => handleDownload(Array.from(selectedPaths))} className="flex flex-col items-center gap-1 text-xs text-[var(--text-secondary)]">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3M3 17v3a2 2 0 002 2h14a2 2 0 002-2v-3" /></svg>
            Download
          </button>
          <button onClick={() => handleStartClipboard("move")} className="flex flex-col items-center gap-1 text-xs text-[var(--text-secondary)]">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" /></svg>
            Move
          </button>
          <button onClick={() => handleStartClipboard("copy")} className="flex flex-col items-center gap-1 text-xs text-[var(--text-secondary)]">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
            Copy
          </button>
          <button onClick={() => handleCompress(Array.from(selectedPaths))} className="flex flex-col items-center gap-1 text-xs text-[var(--text-secondary)]">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" /></svg>
            ZIP
          </button>
          {selectedPaths.size === 1 && (
            <button onClick={() => { const p = Array.from(selectedPaths)[0]; const e = entries.find((e) => e.path === p); if (e && !e.isDirectory) handleShare(p); }} className="flex flex-col items-center gap-1 text-xs text-[var(--text-secondary)]">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>
              Share
            </button>
          )}
          <button onClick={() => handleDelete(Array.from(selectedPaths))} className="flex flex-col items-center gap-1 text-xs text-red-400">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            Delete
          </button>
        </div>
      )}

      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          entry={contextMenu.entry}
          onDownload={() => handleDownload([contextMenu.entry.path])}
          onDelete={() => handleDelete([contextMenu.entry.path])}
          onRename={(newName) => handleRename(contextMenu.entry.path, newName)}
          onPreview={() => {
            if (!contextMenu.entry.isDirectory) setPreviewEntry(contextMenu.entry);
          }}
          onShare={() => {
            if (!contextMenu.entry.isDirectory) handleShare(contextMenu.entry.path);
          }}
          onCompress={() => handleCompress([contextMenu.entry.path])}
          onDecompress={() => handleDecompress(contextMenu.entry.path)}
          onEdit={() => { if (!contextMenu.entry.isDirectory) handleEdit(contextMenu.entry); }}
          onInfo={() => {
            setSelectedPaths(new Set([contextMenu.entry.path]));
            setShowInfoPanel(true);
          }}
          onClose={() => setContextMenu(null)}
        />
      )}

      {uploadModalOpen && (
        <UploadModal
          currentPath={currentPath}
          onClose={() => setUploadModalOpen(false)}
          onComplete={() => {
            setUploadModalOpen(false);
            fetchEntries(currentPath);
          }}
        />
      )}

      {previewEntry && (
        <PreviewModal
          entry={previewEntry}
          onClose={() => setPreviewEntry(null)}
          entries={filteredEntries.filter((e) => !e.isDirectory)}
          onNavigate={(entry) => {
            setRecents((prev) => {
              const filtered = prev.filter((r) => r.path !== entry.path);
              const updated = [{ path: entry.path, name: entry.name, extension: entry.extension, time: Date.now() }, ...filtered].slice(0, RECENT_MAX);
              saveRecents(updated);
              return updated;
            });
            setPreviewEntry(entry);
          }}
          isFavorite={favorites.has(previewEntry.path)}
          onToggleFavorite={handleToggleFavorite}
        />
      )}

      {/* Share link toast */}
      {shareUrl && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-[var(--bg-secondary)] border border-white/10 rounded-lg px-4 py-3 shadow-xl max-w-lg w-full mx-4">
          <p className="text-sm mb-2">Share link (valid for 24 hours)</p>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={shareUrl}
              readOnly
              className="flex-1 px-2 py-1 text-xs bg-[var(--bg-card)] rounded border border-white/10 font-mono truncate"
              onClick={(e) => (e.target as HTMLInputElement).select()}
            />
            <button
              onClick={() => {
                navigator.clipboard.writeText(shareUrl).catch(() => {});
                const input = document.querySelector('input[readonly]') as HTMLInputElement;
                if (input) { input.select(); document.execCommand("copy"); }
              }}
              className="px-2 py-1 text-xs bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded transition-colors shrink-0"
            >
              Copy
            </button>
            <button
              onClick={() => setShareUrl(null)}
              className="text-xs text-[var(--text-secondary)] hover:text-white shrink-0"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Text editor */}
      {editEntry && (
        <TextEditor
          entry={editEntry}
          onClose={() => setEditEntry(null)}
          onSaved={() => fetchEntries(currentPath)}
        />
      )}

      {/* Shortcuts help */}
      {showShortcuts && (
        <ShortcutsHelp onClose={() => setShowShortcuts(false)} />
      )}


      {/* Global search modal */}
      {showGlobalSearch && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/60" onClick={() => setShowGlobalSearch(false)}>
          <div className="bg-[var(--bg-secondary)] rounded-xl w-full max-w-2xl mx-4 max-h-[70vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-white/10">
              <input
                type="text"
                value={globalSearchQuery}
                onChange={(e) => {
                  setGlobalSearchQuery(e.target.value);
                  handleGlobalSearch(e.target.value);
                }}
                placeholder="Search across all folders... (2+ characters)"
                className="w-full px-3 py-2 text-sm bg-[var(--bg-card)] rounded-lg border border-white/10 focus:border-[var(--accent)] focus:outline-none"
                autoFocus
              />
            </div>
            <div className="flex-1 overflow-auto">
              {globalSearchLoading ? (
                <div className="py-8 text-center text-[var(--text-secondary)]">Searching...</div>
              ) : globalSearchResults.length === 0 ? (
                <div className="py-8 text-center text-[var(--text-secondary)]">
                  {globalSearchQuery.length >= 2 ? "No results." : "Type to search."}
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {globalSearchResults.map((r) => (
                    <div
                      key={r.path}
                      className="px-5 py-2 hover:bg-white/5 cursor-pointer flex items-center justify-between"
                      onClick={() => {
                        if (r.isDirectory) {
                          navigateTo(r.path);
                        } else {
                          const dir = r.path.split("/").slice(0, -1).join("/") || "/";
                          navigateTo(dir);
                        }
                        setShowGlobalSearch(false);
                        setGlobalSearchQuery("");
                        setGlobalSearchResults([]);
                      }}
                    >
                      <div>
                        <div className="text-sm">{r.name}</div>
                        <div className="text-xs text-[var(--text-secondary)]">{r.path}</div>
                      </div>
                      <span className="text-xs text-[var(--text-secondary)]">
                        {r.isDirectory ? "Folder" : ""}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {loading && <LoadingOverlay message={loadingMessage} />}
    </div>
  );
}
