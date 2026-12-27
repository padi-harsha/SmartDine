import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToastStore } from '@/store/useToastStore';

export function ToastContainer() {
  const { toasts, dismissToast } = useToastStore();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 left-4 right-4 z-[60] flex flex-col items-start gap-2.5 sm:bottom-5 sm:left-5 sm:right-auto sm:max-w-sm"
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const isErr = toast.variant === 'error';
          const isSuccess = toast.variant === 'success' || !toast.variant;
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              role="status"
              className={`pointer-events-auto flex w-full items-start gap-3 rounded-lg border px-4 py-3 shadow-editorial ${
                isErr
                  ? 'border-red-300 bg-red-50 text-red-950'
                  : 'border-earth/25 bg-ivory-50 text-ink'
              }`}
            >
              {isErr ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              ) : isSuccess ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sage-dark" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-dark" />
              )}

              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold leading-snug">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-ink-muted">{toast.description}</p>
                )}
                {toast.actionLabel && toast.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onAction?.();
                      dismissToast(toast.id);
                    }}
                    className="mt-1.5 text-xs font-bold uppercase tracking-wider text-earth underline hover:text-amber-dark"
                  >
                    {toast.actionLabel}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="rounded p-0.5 text-ink-subtle hover:bg-ivory-200 hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
