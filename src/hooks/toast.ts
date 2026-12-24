import { createContext, useContext } from "react";

export interface Notifier {
  notify: (message: string, undo?: () => Promise<void>) => void;
  /** Runs a write and tells the user if it fails. */
  attempt: (write: Promise<void>, failure: string) => void;
}

export const ToastContext = createContext<Notifier | null>(null);

export function useToast(): Notifier {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast needs a ToastProvider above it");
  return value;
}
