interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="toast-enter pointer-events-none fixed bottom-4 right-4 z-[600] rounded-xl border px-3.5 py-2 text-xs font-semibold"
      style={{
        background: "var(--ink)",
        color: "var(--surface)",
        borderColor: "var(--border-strong)",
        boxShadow: "var(--shadow-lg)",
      }}
    >
      {message}
    </div>
  );
}
