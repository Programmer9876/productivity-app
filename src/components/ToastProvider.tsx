import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ToastContext, type Notifier } from "@/hooks/toast";
import { isRepeatClick } from "@/utils/clicks";

const VISIBLE_MS = 6000;
const MAX_TOASTS = 4;
const SETTLE_MS = 2000;

interface Toast {
  id: number;
  message: string;
  undo?: () => Promise<void>;
  /** Where focus goes when the toast closes, if it was moved to Undo. */
  returnTo?: HTMLElement;
}

const confirmLeaving = (event: BeforeUnloadEvent) => event.preventDefault();

function ToastItem({
  toast,
  onUndo,
  onClose,
}: {
  toast: Toast;
  onUndo: (undo: () => Promise<void>) => void;
  onClose: (id: number) => void;
}) {
  const { id, message, undo, returnTo } = toast;
  // Stays up while the pointer or keyboard focus is on it.
  const [held, setHeld] = useState(returnTo !== undefined);

  useEffect(() => {
    if (held) return;
    const timeout = setTimeout(() => onClose(id), VISIBLE_MS);
    return () => clearTimeout(timeout);
  }, [held, id, onClose]);

  const close = () => {
    returnTo?.focus();
    onClose(id);
  };

  return (
    <div
      className="pointer-events-auto flex max-w-full items-center gap-4 rounded-lg bg-ink px-4 py-3 text-sm text-surface shadow-lg"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={(event) =>
        setHeld(event.currentTarget.contains(document.activeElement))
      }
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      onKeyDown={(event) => event.key === "Escape" && close()}
    >
      <span className="min-w-0 break-words">{message}</span>
      {undo && (
        <button
          type="button"
          autoFocus={returnTo !== undefined}
          onClick={(event) => {
            if (isRepeatClick(event)) return;
            onUndo(undo);
            close();
          }}
          className="font-semibold underline"
        >
          Undo
        </button>
      )}
    </div>
  );
}

/** Short messages at the bottom of the screen, and a record of unsaved writes. */
export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const unsaved = useRef(new Set<Promise<void>>());

  const close = useCallback(
    (id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)),
    [],
  );

  const notify = useCallback<Notifier["notify"]>((message, { undo, focusUndo } = {}) => {
    const returnTo = focusUndo ? document.activeElement?.closest("section") : undefined;
    const toast: Toast = { id: nextId.current, message, undo, returnTo: returnTo ?? undefined };
    nextId.current += 1;
    setToasts((current) => [...current, toast].slice(-MAX_TOASTS));
  }, []);

  const attempt = useCallback<Notifier["attempt"]>(
    (write, failure) => {
      const pending = unsaved.current;
      pending.add(write);
      // Unsaved writes only live in memory, so closing the page would lose them.
      window.addEventListener("beforeunload", confirmLeaving);
      write
        .catch((error) => {
          console.error(failure, error);
          notify(failure);
        })
        .finally(() => {
          pending.delete(write);
          if (pending.size === 0) window.removeEventListener("beforeunload", confirmLeaving);
        });
    },
    [notify],
  );

  const settled = useCallback<Notifier["settled"]>(
    () =>
      Promise.race([
        Promise.allSettled([...unsaved.current]).then(() => true),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), SETTLE_MS)),
      ]),
    [],
  );

  const notifier = useMemo<Notifier>(
    () => ({ notify, attempt, settled }),
    [notify, attempt, settled],
  );
  const handleUndo = useCallback(
    (undo: () => Promise<void>) => attempt(undo(), "Couldn't undo that. Try again."),
    [attempt],
  );

  return (
    <ToastContext.Provider value={notifier}>
      {children}
      <div
        role="status"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-20 flex flex-col items-center gap-2"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onUndo={handleUndo} onClose={close} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
