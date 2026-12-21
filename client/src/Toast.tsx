import { useCallback, useState } from 'react';
import { IconAlertTriangle, IconCheck, IconInfo, IconX } from './icons';

export type ToastItem = {
  id: number;
  message: string;
  tone?: 'info' | 'success' | 'error';
};

let nextToastId = 1;

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = nextToastId++;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  return { toasts, pushToast, dismiss };
}

export function ToastStack({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: number) => void }) {
  if (toasts.length === 0) return null;
  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const tone = t.tone ?? 'info';
        const iconCls =
          tone === 'error'
            ? 'text-[var(--color-error)]'
            : tone === 'success'
              ? 'text-[var(--color-success)]'
              : 'text-[var(--color-info)]';
        const borderCls =
          tone === 'error'
            ? 'border-[var(--color-error)]/40 bg-status-error-bg'
            : tone === 'success'
              ? 'border-[var(--color-success)]/40 bg-status-success-bg'
              : 'border-primary-border bg-[var(--color-surface)]';
        return (
          <div
            key={t.id}
            role={tone === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-lg border ${borderCls} px-3.5 py-2.5 text-[13px] font-medium text-ink shadow-dialog animate-slide-up`}
          >
            <span className={`mt-0.5 shrink-0 ${iconCls}`}>
              {tone === 'error' ? (
                <IconAlertTriangle className="h-4 w-4" />
              ) : tone === 'success' ? (
                <IconCheck className="h-4 w-4" />
              ) : (
                <IconInfo className="h-4 w-4" />
              )}
            </span>
            <span className="min-w-0 flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-text-muted transition-colors duration-fast hover:bg-neutral-bg hover:text-ink"
            >
              <IconX className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
