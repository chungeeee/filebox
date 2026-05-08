"use client";

interface ShortcutsHelpProps {
  onClose: () => void;
}

const shortcuts = [
  { key: "Delete", desc: "Delete selected items" },
  { key: "Escape", desc: "Clear selection / close modal" },
  { key: "Ctrl + A", desc: "Select all" },
  { key: "Shift + Click", desc: "Range select" },
  { key: "Alt + ←", desc: "Go back" },
  { key: "Alt + →", desc: "Go forward" },
  { key: "Backspace", desc: "Parent folder" },
  { key: "i", desc: "Toggle info panel" },
  { key: "?", desc: "Keyboard shortcuts" },
  { key: "Ctrl + S", desc: "Save in editor" },
  { key: "←", desc: "Previous file in preview" },
  { key: "→", desc: "Next file in preview" },
  { key: "Enter", desc: "Open selected" },
  { key: "/", desc: "Focus search" },
];

export default function ShortcutsHelp({ onClose }: ShortcutsHelpProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="bg-[var(--bg-secondary)] rounded-xl w-full max-w-md mx-4 overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 className="text-lg font-semibold">Keyboard shortcuts</h2>
          <button onClick={onClose} className="text-[var(--text-secondary)] hover:text-white transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="p-5 space-y-2 max-h-[60vh] overflow-auto">
          {shortcuts.map((s) => (
            <div key={s.key} className="flex items-center justify-between">
              <span className="text-sm text-[var(--text-secondary)]">{s.desc}</span>
              <kbd className="px-2 py-0.5 text-xs bg-[var(--bg-card)] rounded border border-white/10 font-mono">{s.key}</kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
