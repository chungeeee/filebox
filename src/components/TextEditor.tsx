"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { FileEntry } from "./DriveApp";

interface TextEditorProps {
  entry: FileEntry;
  onClose: () => void;
  onSaved: () => void;
}

export default function TextEditor({ entry, onClose, onSaved }: TextEditorProps) {
  const [content, setContent] = useState("");
  const [originalContent, setOriginalContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hasChanges = content !== originalContent;

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`/api/files/edit?path=${encodeURIComponent(entry.path)}`);
        if (res.ok) {
          const data = await res.json();
          setContent(data.content);
          setOriginalContent(data.content);
        } else {
          const data = await res.json();
          setError(data.error || "Failed to load the file.");
        }
      } catch {
        setError("Failed to reach the server.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [entry.path]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/files/edit", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: entry.path, content }),
      });
      if (res.ok) {
        setOriginalContent(content);
        onSaved();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to save.");
      }
    } catch {
      alert("Failed to reach the server.");
    } finally {
      setSaving(false);
    }
  }, [content, entry.path, onSaved]);

  // Ctrl+S to save
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        if (hasChanges) handleSave();
      }
      if (e.key === "Escape") {
        if (hasChanges) {
          if (confirm("You have unsaved changes. Close anyway?")) onClose();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [hasChanges, handleSave, onClose]);

  // Tab key support
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const textarea = textareaRef.current;
      if (!textarea) return;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newContent = content.substring(0, start) + "  " + content.substring(end);
      setContent(newContent);
      requestAnimationFrame(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 2;
      });
    }
  };

  const lineCount = content.split("\n").length;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-primary)]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-[var(--bg-secondary)] border-b border-white/10">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium">{entry.name}</span>
          {hasChanges && <span className="text-xs text-yellow-400">Modified</span>}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--text-secondary)]">
            {lineCount} lines | Ctrl+S to save
          </span>
          <button
            onClick={handleSave}
            disabled={!hasChanges || saving}
            className="px-3 py-1 text-sm bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg transition-colors disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save"}
          </button>
          <button
            onClick={() => {
              if (hasChanges) {
                if (confirm("You have unsaved changes. Close anyway?")) onClose();
              } else {
                onClose();
              }
            }}
            className="px-3 py-1 text-sm bg-[var(--bg-card)] hover:bg-white/10 rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-full text-[var(--text-secondary)]">Loading...</div>
        ) : error ? (
          <div className="flex items-center justify-center h-full text-red-400">{error}</div>
        ) : (
          <div className="flex h-full">
            {/* Line numbers */}
            <div className="w-12 bg-[var(--bg-secondary)] border-r border-white/5 overflow-hidden text-right pr-2 pt-2 select-none text-xs text-[var(--text-secondary)]/40 font-mono leading-[1.5rem]">
              {Array.from({ length: lineCount }, (_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            {/* Text area */}
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={handleKeyDown}
              spellCheck={false}
              className="flex-1 bg-transparent text-sm font-mono p-2 resize-none focus:outline-none leading-[1.5rem] overflow-auto"
              style={{ tabSize: 2 }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
