"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { FileEntry } from "./DriveApp";

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".bmp", ".heic", ".heif"]);
const VIDEO_EXTS = new Set([".mp4", ".mkv", ".avi", ".webm", ".mov"]);
const AUDIO_EXTS = new Set([".mp3", ".flac", ".aac", ".ogg", ".wav", ".m4a"]);
const TEXT_EXTS = new Set([".txt", ".log", ".md", ".json", ".xml", ".html", ".css", ".js", ".ts", ".tsx", ".jsx", ".py", ".sh", ".yml", ".yaml", ".toml", ".ini", ".cfg", ".srt", ".ass", ".smi"]);
const CODE_EXTS = new Set([".json", ".xml", ".html", ".css", ".js", ".ts", ".tsx", ".jsx", ".py", ".sh", ".yml", ".yaml", ".toml", ".ini", ".cfg"]);

interface PreviewModalProps {
  entry: FileEntry;
  onClose: () => void;
  entries?: FileEntry[];
  onNavigate?: (entry: FileEntry) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (path: string) => void;
}

/** Simple markdown to HTML converter */
function renderMarkdown(text: string): string {
  let html = text
    // Escape HTML
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Code blocks (```)
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, '<pre class="md-code-block"><code>$2</code></pre>');
  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code class="md-inline-code">$1</code>');
  // Headers
  html = html.replace(/^#### (.+)$/gm, '<h4 class="md-h4">$1</h4>');
  html = html.replace(/^### (.+)$/gm, '<h3 class="md-h3">$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2 class="md-h2">$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1 class="md-h1">$1</h1>');
  // Bold / Italic
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*(.+?)\*/g, "<em>$1</em>");
  // Links
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="md-link" target="_blank" rel="noopener">$1</a>');
  // Unordered lists
  html = html.replace(/^[-*] (.+)$/gm, '<li class="md-li">$1</li>');
  // Ordered lists
  html = html.replace(/^\d+\. (.+)$/gm, '<li class="md-li-ordered">$1</li>');
  // Horizontal rule
  html = html.replace(/^---$/gm, '<hr class="md-hr" />');
  // Line breaks (double newline = paragraph)
  html = html.replace(/\n\n/g, '<br/><br/>');

  return html;
}

export default function PreviewModal({ entry, onClose, entries, onNavigate, isFavorite, onToggleFavorite }: PreviewModalProps) {
  const [textContent, setTextContent] = useState<string | null>(null);
  const [textLoading, setTextLoading] = useState(false);

  const ext = entry.extension;
  const previewUrl = `/api/files/preview?path=${encodeURIComponent(entry.path)}`;
  const downloadUrl = `/api/files/download?path=${encodeURIComponent(entry.path)}`;
  const isMarkdown = ext === ".md";
  const isCode = CODE_EXTS.has(ext);

  useEffect(() => {
    if (TEXT_EXTS.has(ext)) {
      setTextLoading(true);
      fetch(previewUrl)
        .then((res) => {
          if (res.ok) return res.text();
          throw new Error("Load failed");
        })
        .then(setTextContent)
        .catch(() => setTextContent("Failed to load the file."))
        .finally(() => setTextLoading(false));
    }
  }, [ext, previewUrl]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  // Navigation
  const currentIndex = entries ? entries.findIndex((e) => e.path === entry.path) : -1;
  const hasPrev = currentIndex > 0;
  const hasNext = entries ? currentIndex < entries.length - 1 : false;

  const goPrev = useCallback(() => {
    if (hasPrev && entries && onNavigate) {
      onNavigate(entries[currentIndex - 1]);
    }
  }, [hasPrev, entries, onNavigate, currentIndex]);

  const goNext = useCallback(() => {
    if (hasNext && entries && onNavigate) {
      onNavigate(entries[currentIndex + 1]);
    }
  }, [hasNext, entries, onNavigate, currentIndex]);

  // Arrow key navigation
  useEffect(() => {
    const handleNav = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
    };
    window.addEventListener("keydown", handleNav);
    return () => window.removeEventListener("keydown", handleNav);
  }, [goPrev, goNext]);

  const renderedMarkdown = useMemo(() => {
    if (isMarkdown && textContent) return renderMarkdown(textContent);
    return null;
  }, [isMarkdown, textContent]);

  const renderTextPreview = () => {
    if (textLoading) {
      return <p className="text-[var(--text-secondary)] p-8">Loading...</p>;
    }
    if (!textContent) return null;

    // Markdown rendering
    if (isMarkdown && renderedMarkdown) {
      return (
        <div
          className="w-full max-h-[80vh] overflow-auto p-6 bg-[var(--bg-card)] rounded-lg text-sm markdown-preview"
          dangerouslySetInnerHTML={{ __html: renderedMarkdown }}
        />
      );
    }

    // Code with line numbers
    const lines = textContent.split("\n");
    const lineNumWidth = String(lines.length).length;

    return (
      <div className="w-full max-h-[80vh] overflow-auto bg-[var(--bg-card)] rounded-lg text-sm font-mono">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, i) => (
              <tr key={i} className="hover:bg-white/5">
                <td className="text-right pr-3 pl-3 py-0 select-none text-[var(--text-secondary)]/50 border-r border-white/5 align-top whitespace-nowrap" style={{ minWidth: `${lineNumWidth + 2}ch` }}>
                  {i + 1}
                </td>
                <td className="pl-3 pr-4 py-0 whitespace-pre-wrap break-all">
                  {line || "\n"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderPreview = () => {
    if (IMAGE_EXTS.has(ext)) {
      return (
        <img
          src={previewUrl}
          alt={entry.name}
          className="max-w-full max-h-[80vh] object-contain"
        />
      );
    }

    if (VIDEO_EXTS.has(ext)) {
      return (
        <video
          src={previewUrl}
          controls
          autoPlay
          className="max-w-full max-h-[80vh]"
        />
      );
    }

    if (AUDIO_EXTS.has(ext)) {
      return (
        <div className="flex flex-col items-center gap-4 p-8">
          <svg className="w-20 h-20 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
          </svg>
          <p className="text-lg">{entry.name}</p>
          <audio src={previewUrl} controls autoPlay className="w-80" />
        </div>
      );
    }

    if (TEXT_EXTS.has(ext)) {
      return renderTextPreview();
    }

    if (ext === ".pdf") {
      return (
        <iframe
          src={previewUrl}
          className="w-full h-[80vh]"
          title={entry.name}
        />
      );
    }

    return (
      <div className="text-center p-8">
        <p className="text-[var(--text-secondary)] mb-4">
          Preview is not supported for this file type.
        </p>
        <a
          href={downloadUrl}
          download={entry.name}
          className="px-4 py-2 bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg transition-colors inline-block"
        >
          Download
        </a>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80"
      onClick={onClose}
    >
      <div
        className="relative w-full h-full md:w-auto md:h-auto md:max-w-[95vw] md:max-h-[95vh] flex flex-col items-center"
        style={{ minWidth: TEXT_EXTS.has(ext) ? "min(800px, 95vw)" : undefined }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-full flex items-center justify-between mb-2">
          <span className="text-sm text-[var(--text-secondary)] truncate max-w-md">
            {entry.name}
          </span>
          <div className="flex items-center gap-2">
            {hasPrev && (
              <button onClick={goPrev} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors" title="Previous (←)">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            )}
            {hasNext && (
              <button onClick={goNext} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors" title="Next (→)">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            )}
            {onToggleFavorite && (
              <button
                onClick={() => onToggleFavorite(entry.path)}
                className={`p-1.5 rounded-lg transition-colors ${isFavorite ? "text-yellow-400" : "text-white/30 hover:text-yellow-400"}`}
                title={isFavorite ? "Unstar" : "Star"}
              >
                <svg className="w-5 h-5" fill={isFavorite ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              </button>
            )}
            <a
              href={downloadUrl}
              download={entry.name}
              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
              title="Download"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3M3 17v3a2 2 0 002 2h14a2 2 0 002-2v-3" />
              </svg>
            </a>
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
              title="Close"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="bg-[var(--bg-secondary)] md:rounded-xl overflow-hidden flex items-center justify-center w-full flex-1 md:flex-none">
          {renderPreview()}
        </div>
      </div>
    </div>
  );
}
