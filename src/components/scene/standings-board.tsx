"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Roll } from "./roll";
import { useSeen } from "./use-scene";

export interface BoardTeam {
  id: string;
  name: string;
  badge: ReactNode;
  own: boolean;
  position: number;
  points: number;
  record: string;
  href: string | null;
}

/** La classifica sul tabellone: tutto parte da sinistra, la linea arancio è lunga quanto i punti. */
export function StandingsBoard({ teams }: { teams: BoardTeam[] }) {
  const [ref, seen] = useSeen<HTMLElement>(0.15);
  const max = Math.max(1, ...teams.map((t) => t.points));
  return (
    <section ref={ref} className={`scena graduatoria${seen ? " vista" : ""}`} aria-label="La classifica in breve">
      <ol className="pannello">
        {teams.map((t, i) => {
          const body = (
            <>
              <b className="display">{t.position}</b>
              {t.badge}
              <span className="graduatoria-nome">
                {t.name}
                <small>{t.record}</small>
              </span>
              <strong className="display">
                <Roll text={t.points} />
              </strong>
            </>
          );
          return (
            <li key={t.id} data-nostra={t.own ? "" : undefined} style={{ ["--q" as string]: (t.points / max).toFixed(3), ["--i" as string]: i }}>
              {t.href ? (
                <Link href={t.href} className="press">
                  {body}
                </Link>
              ) : (
                <div>{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
