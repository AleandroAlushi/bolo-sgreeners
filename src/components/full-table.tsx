"use client";

import { useState, type ReactNode } from "react";

/** Sul telefono la tabella completa si apre con un tocco (sopra c'è già il tabellone); da tablet in su c'è sempre. */
export function FullTable({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {!open && (
        <button type="button" onClick={() => setOpen(true)} className="tasto-piccolo tasto-largo min-h-11 md:hidden">
          {label}
        </button>
      )}
      <div className={open ? undefined : "hidden md:block"}>{children}</div>
    </>
  );
}
