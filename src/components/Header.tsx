"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";

interface HeaderProps {
  nickname: string;
  viewMode: "grid" | "list";
  onViewModeChange: (mode: "grid" | "list") => void;
  onUpload: () => void;
  onNewFolder: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCount: number;
  onDeleteSelected: () => void;
  onDownloadSelected: () => void;
  onMoveSelected: () => void;
  onCopySelected: () => void;
  clipboardMode: "move" | "copy" | null;
  onPaste: () => void;
  onCancelClipboard: () => void;
  clipboardCount: number;
  canGoBack: boolean;
  canGoForward: boolean;
  onGoBack: () => void;
  onGoForward: () => void;
  // New props
  showTrash: boolean;
  onToggleTrash: () => void;
  showFavoritesOnly: boolean;
  onToggleFavorites: () => void;
  showRecent: boolean;
  onToggleRecent: () => void;
  showInfoPanel: boolean;
  onToggleInfoPanel: () => void;
  onCompressSelected?: () => void;
  onShareSelected?: () => void;
  onGlobalSearch?: () => void;
  onLargeFiles?: () => void;
  onToggleSidebar?: () => void;
  onGoHome?: () => void;
}

export default function Header({
  nickname,
  viewMode,
  onViewModeChange,
  onUpload,
  onNewFolder,
  searchQuery,
  onSearchChange,
  selectedCount,
  onDeleteSelected,
  onDownloadSelected,
  onMoveSelected,
  onCopySelected,
  clipboardMode,
  onPaste,
  onCancelClipboard,
  clipboardCount,
  canGoBack,
  canGoForward,
  onGoBack,
  onGoForward,
  showTrash,
  showRecent,
  onCompressSelected,
  onShareSelected,
  onToggleSidebar,
  onGoHome,
}: HeaderProps) {
  const [, setMobileMenuOpen] = useState(false);
  void setMobileMenuOpen;
  return (
    <header className="sticky top-0 z-40 bg-[var(--bg-secondary)]/95 backdrop-blur border-b border-white/5">
      <div className="flex items-center gap-2 px-4 py-3">
        {/* Mobile sidebar toggle */}
        <button
          onClick={onToggleSidebar}
          className="p-1.5 rounded-lg hover:bg-white/10 md:hidden"
          title="Menu"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        {/* Back / forward (desktop only) */}
        <button onClick={onGoBack} disabled={!canGoBack} className="hidden md:block p-1.5 rounded-lg transition-colors disabled:opacity-30 hover:bg-white/10" title="Back (Alt+←)">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <button onClick={onGoForward} disabled={!canGoForward} className="hidden md:block p-1.5 rounded-lg transition-colors disabled:opacity-30 hover:bg-white/10" title="Forward (Alt+→)">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>

        {/* Logo */}
        <h1 className="text-lg font-bold whitespace-nowrap cursor-pointer hover:text-[var(--accent)] transition-colors" onClick={onGoHome}>Drive</h1>

        {/* Search (desktop only) */}
        <div className="hidden md:block flex-1 max-w-sm min-w-0">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search..."
            className="w-full px-3 py-1.5 text-sm bg-[var(--bg-card)] rounded-lg border border-white/10 focus:border-[var(--accent)] focus:outline-none transition-colors"
          />
        </div>

        {/* Desktop-only buttons */}
        <div className="hidden md:flex items-center gap-2">
          {/* Clipboard mode bar */}
          {clipboardMode ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-[var(--text-secondary)]">
                {clipboardCount} item{clipboardCount > 1 ? "s" : ""} ready to {clipboardMode === "move" ? "move" : "copy"} — open the destination folder
              </span>
              <button onClick={onPaste} className="px-3 py-1.5 text-sm bg-green-600 hover:bg-green-700 rounded-lg transition-colors">Paste here</button>
              <button onClick={onCancelClipboard} className="px-3 py-1.5 text-sm bg-[var(--bg-card)] hover:bg-white/10 rounded-lg transition-colors">Cancel</button>
            </div>
          ) : (
            <>
              {/* Selection actions */}
              {selectedCount > 0 && (
                <div className="flex items-center gap-1">
                  <span className="text-sm text-[var(--text-secondary)] mr-1">{selectedCount} selected</span>
                  <button onClick={onDownloadSelected} className="p-1.5 text-sm hover:bg-white/10 rounded-lg transition-colors" title="Download">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3M3 17v3a2 2 0 002 2h14a2 2 0 002-2v-3" /></svg>
                  </button>
                  <button onClick={onMoveSelected} className="p-1.5 text-sm hover:bg-white/10 rounded-lg transition-colors" title="Cut (move)">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" /></svg>
                  </button>
                  <button onClick={onCopySelected} className="p-1.5 text-sm hover:bg-white/10 rounded-lg transition-colors" title="Copy">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                  </button>
                  <button onClick={onCompressSelected} className="p-1.5 text-sm hover:bg-white/10 rounded-lg transition-colors" title="Compress">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" /></svg>
                  </button>
                  {selectedCount === 1 && (
                    <button onClick={onShareSelected} className="p-1.5 text-sm hover:bg-white/10 rounded-lg transition-colors" title="Share">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>
                    </button>
                  )}
                  <button onClick={onDeleteSelected} className="p-1.5 text-sm text-red-400 hover:bg-red-400/10 rounded-lg transition-colors" title="Delete">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </div>
              )}

              {/* Upload / new folder */}
              {!showTrash && !showRecent && (
                <>
                  <button onClick={onUpload} className="px-3 py-1.5 text-sm bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg transition-colors">Upload</button>
                  <button onClick={onNewFolder} className="px-3 py-1.5 text-sm bg-[var(--bg-card)] hover:bg-white/10 rounded-lg border border-white/10 transition-colors">New folder</button>
                </>
              )}
            </>
          )}
        </div>

        <div className="flex-1 md:hidden" />

        {/* View toggle */}
        <div className="flex border border-white/10 rounded-lg overflow-hidden">
          <button
            onClick={() => onViewModeChange("list")}
            className={`p-1.5 transition-colors ${viewMode === "list" ? "bg-[var(--accent)]" : "bg-[var(--bg-card)] hover:bg-white/10"}`}
            title="List view"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <button
            onClick={() => onViewModeChange("grid")}
            className={`p-1.5 transition-colors ${viewMode === "grid" ? "bg-[var(--accent)]" : "bg-[var(--bg-card)] hover:bg-white/10"}`}
            title="Grid view"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zm10 0a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" /></svg>
          </button>
        </div>

        {/* User */}
        <div className="flex items-center gap-2 ml-1">
          <span className="text-sm text-[var(--text-secondary)] hidden md:inline">{nickname}</span>
          <button onClick={() => signOut({ callbackUrl: "/login" })} className="text-sm text-[var(--text-secondary)] hover:text-white transition-colors">Sign out</button>
        </div>
      </div>

      {/* Mobile second row: search + upload + new folder */}
      <div className="flex md:hidden items-center gap-2 px-4 pb-2">
        <div className="flex-1 min-w-0">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search..."
            className="w-full px-3 py-1.5 text-sm bg-[var(--bg-card)] rounded-lg border border-white/10 focus:border-[var(--accent)] focus:outline-none transition-colors"
          />
        </div>
        {!showTrash && !showRecent && (
          <>
            <button onClick={onUpload} className="px-3 py-1.5 text-sm bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg transition-colors shrink-0">Upload</button>
            <button onClick={onNewFolder} className="px-2 py-1.5 text-sm bg-[var(--bg-card)] hover:bg-white/10 rounded-lg border border-white/10 transition-colors shrink-0">New</button>
          </>
        )}
      </div>
    </header>
  );
}
