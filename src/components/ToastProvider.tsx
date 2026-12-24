import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ToastContext, type Notifier } from "@/hooks/toast";

const VISIBLE_MS = 6000;

interface Toast {
  message: string;
  undo?: () => Promise<void>;
}

/** Shows one short message at a time at the bottom of the screen. */
export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(null), VISIBLE_MS);
    return () => clearTimeout(timeout);
  }, [toast]);

  const attempt = useCallback<Notifier["attempt"]>((write, failure) => {
    write.catch((error) => {
      console.error(failure, error);
      setToast({ message: failure });
    });
  }, []);

  const notifier = useMemo<Notifier>(
    () => ({ notify: (message, undo) => setToast({ message, undo }), attempt }),
    [attempt],
  );

  const handleUndo = () => {
    if (toast?.undo) attempt(toast.undo(), "Couldn't undo that. Try again.");
    setToast(null);
  };

  return (
    <ToastContext.Provider value={notifier}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-20 flex justify-center"
      >
        {toast && (
          <div className="pointer-events-auto flex items-center gap-4 rounded-lg bg-ink px-4 py-3 text-sm text-surface shadow-lg">
            <span className="min-w-0 break-words">{toast.message}</span>
            {toast.undo && (
              <button type="button" onClick={handleUndo} className="font-semibold underline">
                Undo
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
