"use client";

import { useState } from "react";
import { cx } from "./ui";

/**
 * ⓘ accanto al nome di una statistica avanzata (EFF, PER…): al tocco apre una nuvoletta con la
 * spiegazione, sotto il titolo della scheda; si chiude toccando di nuovo o la ×.
 */
export function StatInfo({ info, label }: { info: { title: string; text: string }; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cx(
          "inline-flex h-4 w-4 items-center justify-center rounded-full border text-[0.6rem] font-bold leading-none",
          open ? "border-primary bg-primary text-primary-ink" : "border-muted/60 text-muted hover:border-primary hover:text-primary",
        )}
        aria-label={`Cos'è ${label}?`}
        aria-expanded={open}
      >
        i
      </button>
      {open && (
        <span
          role="note"
          className="absolute right-0 top-6 z-20 w-64 rounded-xl border border-primary/30 bg-surface-2 px-3.5 py-2.5 text-left text-sm font-normal normal-case tracking-normal shadow-xl shadow-black/40"
        >
          <span className="flex items-start gap-2">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-primary">{info.title}</span>
              <span className="mt-0.5 block text-text/90">{info.text}</span>
            </span>
            <button type="button" onClick={() => setOpen(false)} className="-mr-1 text-lg leading-none text-muted hover:text-text" aria-label="Chiudi">
              ×
            </button>
          </span>
        </span>
      )}
    </span>
  );
}
