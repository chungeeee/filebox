"use client";

interface BreadcrumbProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export default function Breadcrumb({ currentPath, onNavigate }: BreadcrumbProps) {
  const segments = currentPath.split("/").filter(Boolean);

  const crumbs: { label: string; path: string }[] = [
    { label: "Root", path: "/" },
  ];

  let accumulated = "";
  for (const seg of segments) {
    accumulated += "/" + seg;
    crumbs.push({ label: seg, path: accumulated });
  }

  return (
    <div className="sticky top-0 z-10 flex items-center gap-1 px-4 py-2 text-sm bg-[var(--bg-secondary)] border-b border-white/5 overflow-x-auto scrollbar-none">
      {crumbs.map((crumb, i) => (
        <span key={crumb.path} className="flex items-center gap-1 whitespace-nowrap">
          {i > 0 && (
            <span className="text-[var(--text-secondary)]">/</span>
          )}
          {i === crumbs.length - 1 ? (
            <span className="text-[var(--text-primary)] font-medium">
              {crumb.label}
            </span>
          ) : (
            <button
              onClick={() => onNavigate(crumb.path)}
              className="text-[var(--accent)] hover:underline"
            >
              {crumb.label}
            </button>
          )}
        </span>
      ))}
    </div>
  );
}
