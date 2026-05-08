"use client";

interface StorageBarProps {
  total: number;
  used: number;
  available: number;
}

function formatSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return (bytes / Math.pow(1024, i)).toFixed(i > 1 ? 1 : 0) + " " + units[i];
}

export default function StorageBar({ total, used, available }: StorageBarProps) {
  const pct = total > 0 ? (used / total) * 100 : 0;
  const color = pct > 90 ? "bg-red-500" : pct > 70 ? "bg-yellow-500" : "bg-[var(--accent)]";

  return (
    <div className="px-4 py-2 bg-[var(--bg-secondary)] border-t border-white/5">
      <div className="flex items-center gap-3">
        <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
          <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
        </div>
        <span className="text-xs text-[var(--text-secondary)] whitespace-nowrap">
          {formatSize(used)} / {formatSize(total)} used ({formatSize(available)} free)
        </span>
      </div>
    </div>
  );
}
