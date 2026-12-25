/** Due colonne di numeri a confronto, con le barre che partono dal centro. */
import type { ReactNode } from "react";
import { formatNumber } from "@/lib/domain/format";

export interface DuelSide {
  name: string;
  /** sotto il nome, in grande: "1° posto", "4-0" */
  note?: string | null;
}
export interface DuelRow {
  label: string;
  a: number;
  b: number;
  digits?: number;
  /** meglio il numero più basso (punti subiti) */
  lower?: boolean;
}

export function Duel({ left, right, rows, children }: { left: DuelSide; right: DuelSide; rows: DuelRow[]; children?: ReactNode }) {
  return (
    <div className="pannello">
      <div className="duello-nomi confronto-nomi">
        {[left, right].map((s, i) => (
          <span key={i}>
            {s.name}
            {s.note && <b className="display">{s.note}</b>}
          </span>
        ))}
      </div>
      <ul className="duello">
        {rows.map((r) => {
          const top = Math.max(r.a, r.b, 0.0001);
          return (
            <li key={r.label} data-meglio={r.a === r.b ? "pari" : (r.lower ? r.a < r.b : r.a > r.b) ? "a" : "b"}>
              <strong className="display tabular-nums">{formatNumber(r.a, r.digits ?? 0)}</strong>
              <span>{r.label}</span>
              <strong className="display tabular-nums">{formatNumber(r.b, r.digits ?? 0)}</strong>
              <i aria-hidden style={{ ["--q" as string]: (r.a / top).toFixed(3) }} />
              <i aria-hidden style={{ ["--q" as string]: (r.b / top).toFixed(3) }} />
            </li>
          );
        })}
      </ul>
      {children}
    </div>
  );
}
