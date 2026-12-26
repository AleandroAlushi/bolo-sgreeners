/** Le celle delle tabelle di statistiche: cifre in fila e prima colonna con il suo segno (numero di maglia, posizione). */
import type { ReactNode } from "react";

/** larghezza di un testo, in cifre: virgola e due punti sono stretti, la percentuale larga */
const width = (s: string) => [...s].reduce((w, c) => w + (/\d/.test(c) ? 1 : c === "%" ? 1.52 : /[,.:]/.test(c) ? 0.48 : c === "+" ? 1.02 : /[-–−]/.test(c) ? 0.72 : 1), 0);
const PAIR = /^(\d+)\/(\d+)$/;

/** Come mettere in fila una colonna: le barre di 7/12 una sotto l'altra, tutto il resto allineato a destra. */
export interface ColumnFit {
  half: number;
  full: number;
}
export function fitColumn(cells: string[]): ColumnFit {
  const pairs = cells.map((c) => PAIR.exec(c)).filter((m) => m !== null);
  return {
    half: pairs.length ? Math.max(...pairs.flatMap((m) => [m[1].length, m[2].length])) : 0,
    full: Math.max(0, ...cells.filter((c) => !PAIR.test(c) && /\d/.test(c)).map(width)),
  };
}

/** Una cella di cifre. La colonna resta centrata sotto la sua intestazione, ma dentro le cifre stanno in fila. */
export function Figure({ text, fit }: { text: string; fit: ColumnFit }) {
  const pair = PAIR.exec(text);
  if (pair)
    return (
      <span className="cifre-coppia" style={{ ["--c" as string]: `${fit.half}ch` }}>
        <span>{pair[1]}</span>/<span>{pair[2]}</span>
      </span>
    );
  // i trattini di "nessun dato" restano al centro
  if (!/\d/.test(text)) return text;
  return (
    <span className="cifre" style={{ ["--c" as string]: `${fit.full.toFixed(2)}ch` }}>
      {text}
    </span>
  );
}

/** Prima colonna: il segno sta nella sua corsia, il nome comincia sempre nello stesso punto, intestazione compresa. */
export function Lead({ sign, children }: { sign?: ReactNode; children: ReactNode }) {
  return (
    <span className="capo">
      <span className="capo-segno">{sign}</span>
      <span className="capo-nome">{children}</span>
    </span>
  );
}

/** Il numero di maglia, su una piccola asse di vetro. */
export function Shirt({ number }: { number: string | number | null | undefined }) {
  if (number === null || number === undefined || number === "") return null;
  return <span className="maglietta-numero display">{number}</span>;
}
