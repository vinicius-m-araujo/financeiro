import { RefreshCw, WifiOff } from 'lucide-react';

interface ErrorToastProps {
  message: string | null;
  onRetry: () => void;
}

export function ErrorToast({ message, onRetry }: ErrorToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      className="fixed right-4 bottom-20 z-40 flex max-w-sm items-center gap-3 rounded-2xl border px-4 py-3 shadow-lg lg:bottom-5"
      style={{
        backgroundColor: 'var(--m-surface-raised)',
        borderColor: 'var(--m-border-strong)',
        color: 'var(--m-text-primary)',
      }}
    >
      <WifiOff className="h-4 w-4 shrink-0 text-[var(--app-expense)]" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold">Falha de sincronização</p>
        <p className="truncate text-xs text-[var(--m-text-secondary)]">{message}</p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-xs font-semibold"
        style={{
          backgroundColor: 'var(--m-primary-container)',
          color: 'var(--m-primary)',
        }}
      >
        <RefreshCw className="h-3 w-3" aria-hidden="true" />
        Reconectar
      </button>
    </div>
  );
}
