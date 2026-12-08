"use client";

import { useId, useState, type ReactNode } from "react";

/**
 * Tendina dei gironi nella pagina Classifica: parte dal nostro girone, gli altri si scelgono dal menu.
 * Le tabelle arrivano già pronte dal server; qui si mostra solo quella scelta.
 */
export function GroupSwitcher({
  options,
  panels,
  initial,
  ownAction,
}: {
  options: { label: string; own: boolean }[];
  panels: ReactNode[];
  initial: number;
  /** link mostrato solo quando è scelto il nostro girone (es. "Giornate") */
  ownAction?: ReactNode;
}) {
  const [index, setIndex] = useState(initial);
  const id = useId();
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <label htmlFor={id} className="eyebrow text-[0.65rem] text-muted">
            Girone
          </label>
          <div className="relative">
            <select
              id={id}
              value={index}
              onChange={(e) => setIndex(Number(e.target.value))}
              className="press appearance-none rounded-full border border-border bg-surface-2 py-1.5 pl-3.5 pr-9 text-sm font-semibold text-text outline-none transition-colors hover:border-primary/60 focus-visible:border-primary"
            >
              {options.map((o, i) => (
                <option key={o.label} value={i}>
                  {o.label}
                  {o.own ? " · il nostro" : ""}
                </option>
              ))}
            </select>
            <svg
              aria-hidden
              viewBox="0 0 20 20"
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            >
              <path
                d="M5 7.5 10 12.5 15 7.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
        {options[index]?.own && ownAction}
      </div>
      {panels.map((p, i) => (
        <div key={i} hidden={i !== index}>
          {p}
        </div>
      ))}
    </div>
  );
}
