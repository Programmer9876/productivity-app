import { createContext, useContext } from "react";

export interface NotifyOptions {
  undo?: () => Promise<void>;
  /** Moves focus to Undo, which is a long way from the list by keyboard. */
  focusUndo?: boolean;
}

export interface Notifier {
  notify: (message: string, options?: NotifyOptions) => void;
  /** Runs a write and tells the user if it fails. */
  attempt: (write: Promise<void>, failure: string) => void;
  /** True once the server has answered every write, false if that takes too long. */
  settled: () => Promise<boolean>;
}

export const ToastContext = createContext<Notifier | null>(null);

export function useToast(): Notifier {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast needs a ToastProvider above it");
  return value;
}
