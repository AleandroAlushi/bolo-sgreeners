"use client";

import { useState, type ReactNode } from "react";
import { cx } from "./ui";

export interface SortColumn {
  key: string;
  label: string;
  title: string;
  /** "high": il valore più alto è il migliore (punti, rimbalzi...); "low": il più basso (perse, falli) */
  better: "high" | "low";
  strong?: boolean;
  /** classi delle celle di questa colonna (es. carattere dei punti in classifica) */
  className?: string;
  /** spiegazione della sigla (statistiche avanzate): si apre toccando la ⓘ accanto all'intestazione */
  info?: { title: string; text: string };
}

export interface SortRow {
  key: string;
  /** prima cella (nome, partita, stagione) */
  head: ReactNode;
  cells: string[];
  /** valori numerici per ordinare, nello stesso ordine delle colonne (null = in fondo) */
  values: (number | null)[];
  className?: string;
  /** classi per singola cella (es. verde/rosso della differenza punti) */
  cellClasses?: (string | undefined)[];
  title?: string;
  /** righe poco indicative (es. pochi minuti nei valori per 30'): restano sotto le altre */
  demote?: boolean;
}

/**
 * Tabella statistiche ordinabile: un tocco sull'intestazione mette in alto il migliore in quella
 * voce, un secondo tocco inverte, un terzo torna all'ordine di partenza (quello ricevuto).
 */
export function SortableTable({
  columns,
  rows,
  firstHeader,
  footer,
  headClassName = "max-w-[12rem]",
  inCard = false,
}: {
  columns: SortColumn[];
  rows: SortRow[];
  firstHeader: string;
  footer?: { head: ReactNode; cells: string[] } | null;
  headClassName?: string;
  /** dentro un riquadro arrotondato: niente margini negativi, la tabella resta dentro i bordi */
  inCard?: boolean;
}) {
  // ordinamento legato al nome della colonna: resta giusto anche se le colonne cambiano (totali / per 30')
  const [sortState, setSort] = useState<{ key: string; best: boolean } | null>(
    null,
  );
  const [infoKey, setInfoKey] = useState<string | null>(null);
  const info = columns.find((c) => c.key === infoKey)?.info ?? null;
  const sortCol = sortState
    ? columns.findIndex((c) => c.key === sortState.key)
    : -1;
  const sort =
    sortState && sortCol >= 0 ? { col: sortCol, best: sortState.best } : null;

  const sorted = sort
    ? [...rows].sort((a, b) => {
        if (!!a.demote !== !!b.demote) return a.demote ? 1 : -1;
        const va = a.values[sort.col];
        const vb = b.values[sort.col];
        if (va === null && vb === null) return 0;
        if (va === null) return 1;
        if (vb === null) return -1;
        const highFirst = (columns[sort.col].better === "high") === sort.best;
        return highFirst ? vb - va : va - vb;
      })
    : rows;

  return (
    <>
      {/* spiegazione della sigla toccata: sopra la tabella, così non viene tagliata dallo scorrimento orizzontale */}
      {info && (
        <div
          role="note"
          className="mb-2 flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/[0.06] px-3.5 py-2.5 text-sm"
        >
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-primary">{info.title}</p>
            <p className="mt-0.5 text-text/90">{info.text}</p>
          </div>
          <button
            type="button"
            onClick={() => setInfoKey(null)}
            className="-mr-1 shrink-0 rounded-full px-1.5 text-lg leading-none text-muted hover:text-text"
            aria-label="Chiudi"
          >
            ×
          </button>
        </div>
      )}
      {/* overscroll-x-none: su iPhone, a fine corsa, la tabella non "rimbalza" lasciando una banda vuota ai lati */}
      <div
        className={cx(
          "overflow-x-auto overscroll-x-none",
          inCard ? "rounded-[inherit]" : "-mx-4 sm:mx-0",
        )}
      >
        <table className="stat-table">
          <thead>
            <tr>
              <th>{firstHeader}</th>
              {columns.map((c, i) => {
                const active = sort?.col === i;
                return (
                  <th
                    key={c.key}
                    title={c.title}
                    aria-sort={
                      active
                        ? (columns[i].better === "high") === sort.best
                          ? "descending"
                          : "ascending"
                        : undefined
                    }
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSort(
                          !active
                            ? { key: c.key, best: true }
                            : sort.best
                              ? { key: c.key, best: false }
                              : null,
                        )
                      }
                      className={cx(
                        "relative inline-flex items-center whitespace-nowrap uppercase hover:text-primary",
                        active && "text-primary",
                      )}
                      title={`Ordina per ${c.title.toLowerCase()}`}
                    >
                      {c.label}
                      {/* la freccia sta di lato e non sposta la scritta: titolo e numeri restano allineati al centro */}
                      {active && (
                        <span
                          aria-hidden
                          className="absolute -right-2.5 text-[0.6rem]"
                        >
                          {sort.best ? "▼" : "▲"}
                        </span>
                      )}
                    </button>
                    {c.info && (
                      <button
                        type="button"
                        onClick={() =>
                          setInfoKey(infoKey === c.key ? null : c.key)
                        }
                        className={cx(
                          "relative ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full border align-middle after:absolute after:-inset-1.5 after:content-[''] text-[0.6rem] font-bold normal-case leading-none",
                          infoKey === c.key
                            ? "border-primary bg-primary text-primary-ink"
                            : "border-muted/60 text-muted hover:border-primary hover:text-primary",
                          active && "ml-3.5",
                        )}
                        aria-label={`Cos'è ${c.label}?`}
                        aria-expanded={infoKey === c.key}
                      >
                        i
                      </button>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.key} className={r.className} title={r.title}>
                <td className={headClassName}>{r.head}</td>
                {r.cells.map((cell, i) => (
                  <td
                    key={columns[i].key}
                    className={cx(
                      "tabular-nums",
                      columns[i].strong && "font-semibold text-text",
                      columns[i].className,
                      r.cellClasses?.[i],
                      sort?.col === i && "bg-primary/5",
                    )}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {footer && (
            <tfoot>
              <tr>
                <td>{footer.head}</td>
                {footer.cells.map((cell, i) => (
                  <td key={columns[i].key} className="tabular-nums">
                    {cell}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </>
  );
}
