import type { ReactNode } from "react";

/** A full-page notice: loading, or something that stops the app from starting. */
export default function Message({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center" role="status">
      <h1 className="text-lg font-semibold">{title}</h1>
      {children && <div className="mt-2 text-muted">{children}</div>}
    </main>
  );
}
