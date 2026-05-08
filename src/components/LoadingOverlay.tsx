"use client";

export default function LoadingOverlay({ message }: { message?: string }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/50">
      <div className="w-10 h-10 border-3 border-white/20 border-t-white rounded-full animate-spin" />
      {message && (
        <p className="mt-4 text-sm text-[var(--text-secondary)]">{message}</p>
      )}
    </div>
  );
}
