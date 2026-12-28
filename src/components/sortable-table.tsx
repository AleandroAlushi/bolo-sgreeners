"use client";

import { useState, type ReactNode } from "react";
import { ScrollX } from "./scroll-x";
import { Figure, Lead, fitColumn } from "./table-cells";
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
  /** segno davanti al nome (numero di maglia, posizione): sta in una corsia sua, larga --segno */
  sign?: ReactNode;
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
  first,
  moreLabel = "Mostra tutto",
  signed = false,
  best = false,
  className,
}: {
  columns: SortColumn[];
  rows: SortRow[];
  firstHeader: string;
  footer?: { head: ReactNode; cells: string[] } | null;
  headClassName?: string;
  /** dentro un riquadro arrotondato: niente margini negativi, la tabella resta dentro i bordi */
  inCard?: boolean;
  /** quante righe mostrare all'inizio: le altre compaiono con il pulsante sotto (l'ordinamento vale su tutte) */
  first?: number;
  moreLabel?: string;
  /** la prima colonna ha la corsia per i segni delle righe */
  signed?: boolean;
  /** accende il valore migliore di ogni colonna e spegne gli zeri */
  best?: boolean;
  className?: string;
}) {
  // ordinamento legato al nome della colonna: resta giusto anche se le colonne cambiano (totali / per 30')
  const [sortState, setSort] = useState<{ key: string; best: boolean } | null>(
    null,
  );
  const [all, setAll] = useState(false);
  const cut = first !== undefined && !all && rows.length > first + 3;
  const [infoKey, setInfoKey] = useState<string | null>(null);
  const info = columns.find((c) => c.key === infoKey)?.info ?? null;
  const sortCol = sortState
    ? columns.findIndex((c) => c.key === sortState.key)
    : -1;
  const sort =
    sortState && sortCol >= 0 ? { col: sortCol, best: sortState.best } : null;

  // il migliore si accende solo se è davvero uno: quattro primi a pari merito non dicono niente
  const tops = columns.map((c, i) => {
    if (!best || c.better !== "high" || c.key === "minutes") return null;
    const values = rows.map((r) => r.values[i]).filter((v): v is number => v !== null);
    const top = Math.max(...values, 0);
    return top > 0 && values.filter((v) => v === top).length <= 2 ? top : null;
  });
  const capo = (sign: ReactNode, head: ReactNode) => (signed ? <Lead sign={sign}>{head}</Lead> : head);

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

  const shown = cut ? sorted.slice(0, first) : sorted;
  // la misura la danno solo le righe che si vedono: un totale a due cifre sposterebbe tutta la colonna dall'intestazione
  const fits = columns.map((_, i) => fitColumn(shown.map((r) => r.cells[i])));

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
            className="tocco -mr-1 shrink-0 rounded-full px-1.5 text-lg leading-none text-muted hover:text-text"
            aria-label="Chiudi"
          >
            ×
          </button>
        </div>
      )}
      <div className={inCard ? undefined : "pannello"}>
        <ScrollX>
        <table className={cx("stat-table", className)}>
          <thead>
            <tr>
              <th>{capo(null, firstHeader)}</th>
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
                    <span className={cx("relative inline-flex items-center", c.info && "con-nota")}>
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
                        // si tocca tutta la cella dell'intestazione, non solo la sigla
                        "relative inline-flex items-center whitespace-nowrap before:absolute before:-inset-x-2 before:-inset-y-3 before:content-[''] hover:text-primary",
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
                          "absolute left-full ml-1 inline-flex h-5 w-5 items-center justify-center rounded-full border after:absolute after:-inset-y-3 after:-left-1 after:-right-3 after:content-[''] text-[0.8125rem] font-bold normal-case leading-none",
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
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.key} className={r.className} title={r.title}>
                <td className={headClassName}>{capo(r.sign, r.head)}</td>
                {r.cells.map((cell, i) => (
                  <td
                    key={columns[i].key}
                    className={cx(
                      "tabular-nums",
                      columns[i].strong && "cifra-forte",
                      columns[i].className,
                      r.cellClasses?.[i],
                      sort?.col === i && "bg-primary/5",
                      best && tops[i] !== null && r.values[i] === tops[i] && "cifra-prima",
                      best && /^(0|0\/0|0,0%|–)$/.test(cell) && "cifra-nulla",
                    )}
                  >
                    <Figure text={cell} fit={fits[i]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {footer && (
            <tfoot>
              <tr>
                <td>{capo(null, footer.head)}</td>
                {footer.cells.map((cell, i) => (
                  <td key={columns[i].key} className={cx("tabular-nums", columns[i].strong && "cifra-forte")}>
                    <Figure text={cell} fit={/\//.test(cell) ? fitColumn([...shown.map((r) => r.cells[i]), cell]) : fitColumn([cell])} />
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
        </ScrollX>
      </div>
      {cut && (
        <button type="button" onClick={() => setAll(true)} className="tasto-piccolo mx-auto mt-3 block">
          {moreLabel}
        </button>
      )}
    </>
  );
}
