"use client";

export type SidebarView = "drive" | "recent" | "favorites" | "trash";

interface SidebarProps {
  activeView: SidebarView;
  onViewChange: (view: SidebarView) => void;
  storageInfo: { total: number; used: number; available: number } | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

function formatSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return (bytes / Math.pow(1024, i)).toFixed(i > 1 ? 1 : 0) + " " + units[i];
}

interface MenuItem {
  id: SidebarView;
  label: string;
  icon: string;
  color: string;
}

const menuItems: MenuItem[] = [
  {
    id: "drive",
    label: "My Drive",
    icon: "M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z",
    color: "text-yellow-400",
  },
  {
    id: "recent",
    label: "Recent",
    icon: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z",
    color: "text-blue-400",
  },
  {
    id: "favorites",
    label: "Starred",
    icon: "M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z",
    color: "text-yellow-400",
  },
  {
    id: "trash",
    label: "Trash",
    icon: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16",
    color: "text-red-400",
  },
];

export default function Sidebar({ activeView, onViewChange, storageInfo, collapsed, onToggleCollapse }: SidebarProps) {
  const pct = storageInfo && storageInfo.total > 0 ? (storageInfo.used / storageInfo.total) * 100 : 0;
  const barColor = pct > 90 ? "bg-red-500" : pct > 70 ? "bg-yellow-500" : "bg-[var(--accent)]";

  return (
    <>
    <aside className={`bg-[var(--bg-secondary)] border-r border-white/5 flex flex-col shrink-0 transition-all duration-200
      fixed md:relative top-0 bottom-0 left-0 z-30 pt-24 md:pt-0
      ${collapsed ? "w-12 -translate-x-full md:translate-x-0" : "w-52 translate-x-0"}
    `}>
      {/* Collapse / expand */}
      <button
        onClick={onToggleCollapse}
        className="p-3 hover:bg-white/5 transition-colors text-[var(--text-secondary)] self-end"
        title={collapsed ? "Expand" : "Collapse"}
      >
        <svg className={`w-4 h-4 transition-transform ${collapsed ? "rotate-180 hidden md:block" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={collapsed ? "M11 19l-7-7 7-7" : "M11 19l-7-7 7-7"} />
        </svg>
        {/* Mobile close icon */}
        {!collapsed && (
          <svg className="w-4 h-4 md:hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        )}
      </button>

      {/* Menu */}
      <nav className="flex-1 px-1.5 space-y-0.5 overflow-auto">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => { onViewChange(item.id); if (window.innerWidth < 768) onToggleCollapse(); }}
            className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm transition-colors
              ${activeView === item.id
                ? "bg-white/10 text-white"
                : "text-[var(--text-secondary)] hover:bg-white/5 hover:text-white"
              }`}
            title={collapsed ? item.label : undefined}
          >
            <svg className={`w-5 h-5 shrink-0 ${activeView === item.id ? item.color : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={item.icon} />
            </svg>
            {!collapsed && <span>{item.label}</span>}
          </button>
        ))}
      </nav>

      {/* Storage */}
      {storageInfo && (
        <div className={`p-3 border-t border-white/5 ${collapsed ? "hidden" : ""}`}>
          <div className="h-1.5 bg-white/10 rounded-full overflow-hidden mb-1.5">
            <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {formatSize(storageInfo.used)} / {formatSize(storageInfo.total)}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {formatSize(storageInfo.available)} free
          </p>
        </div>
      )}
    </aside>
    {!collapsed && (
      <div className="fixed inset-0 z-20 bg-black/40 md:hidden" onClick={onToggleCollapse} />
    )}
    </>
  );
}
