"use client";

import Link from "next/link";
import { useState } from "react";
import { formatDate } from "@/lib/domain/format";
import { RECORD_STATS, type RecordEntry, type RecordScope, type TeamGameRecord } from "@/lib/domain/records";
import { Roll } from "./scene/roll";
import { cx } from "./ui";

/** Selettore "Di sempre / 2026-27 / …" sopra un gruppo di record. */
function ScopePills({ scopes, current, onPick }: { scopes: RecordScope[]; current: string; onPick: (id: string) => void }) {
  if (scopes.length < 2) return null;
  return (
    <div className="linguette mb-4" role="group" aria-label="Periodo">
      {scopes.map((s) => (
        <button
          key={s.id}
          type="button"
          aria-pressed={s.id === current}
          onClick={() => onPick(s.id)}
          className={cx(
            "shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition",
            s.id === current ? "bg-primary text-primary-ink" : "bg-surface-2 text-muted hover:text-text",
          )}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

const where = (r: RecordEntry) => `${r.away ? "@" : "vs"} ${r.opponent} · ${formatDate(r.date, "day-month")} ${r.date?.slice(0, 4) ?? ""}`;

/** Career high di un giocatore: di sempre o di una stagione, una card per statistica. */
export function PersonalRecords({ scopes }: { scopes: RecordScope[] }) {
  const [current, setCurrent] = useState(scopes[0]?.id ?? "sempre");
  const scope = scopes.find((s) => s.id === current) ?? scopes[0];
  if (!scope) return null;
  // una statistica mai messa a segno non è un record: non si mostra
  const reached = RECORD_STATS.filter(({ key }) => scope.records[key].length > 0);
  return (
    <div>
      <ScopePills scopes={scopes} current={scope.id} onPick={setCurrent} />
      {reached.length === 0 && <p className="text-muted">Ancora nessun record in questo periodo.</p>}
      <ul className={cx("primati", reached.length > 0 && "pannello")}>
        {reached.map(({ key, label }) => {
          const r = scope.records[key][0];
          return (
            <li key={key}>
              <strong className="display"><Roll text={r.value} /></strong>
              <span>
                <b>{label}</b>
                <Link href={`/partite/${r.matchId}`}>{where(r)}</Link>
                {r.ties > 0 && <small>eguagliato {r.ties === 1 ? "un'altra volta" : `altre ${r.ties} volte`}</small>}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Record di squadra: le 3 migliori prestazioni individuali per statistica, più i record delle partite. */
export function TeamRecords({ scopes, games }: { scopes: RecordScope[]; games?: Record<string, TeamGameRecord[]> }) {
  const [current, setCurrent] = useState(scopes[0]?.id ?? "sempre");
  const scope = scopes.find((s) => s.id === current) ?? scopes[0];
  if (!scope) return null;
  const gameRecords = games?.[scope.id] ?? [];
  return (
    <div>
      <ScopePills scopes={scopes} current={scope.id} onPick={setCurrent} />
      <div className="albo">
        {RECORD_STATS.map(({ key, label }) => {
          const top = scope.records[key];
          if (top.length === 0) return null;
          return (
            <section key={key} className="pannello">
              <h3>{label} in una partita</h3>
              <ol>
                {top.map((r) => (
                  <li key={`${r.matchId}-${r.playerSlug}`} data-primo={r.value === top[0].value ? "" : undefined}>
                    <strong className="display tabular-nums">{r.value}</strong>
                    <span>
                      {r.playerSlug ? <Link href={`/giocatori/${r.playerSlug}`}>{r.playerName}</Link> : <b>{r.playerName}</b>}
                      <Link href={`/partite/${r.matchId}`}>{where(r)}</Link>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
        {gameRecords.length > 0 && (
          <section className="pannello">
            <h3>Partite</h3>
            <ul>
              {gameRecords.map((g) => (
                <li key={g.label}>
                  <strong className="display tabular-nums">{g.value}</strong>
                  <span>
                    <b>{g.label}</b>
                    <Link href={`/partite/${g.matchId}`}>{g.detail}</Link>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
