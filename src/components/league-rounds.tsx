"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { RoundMatch } from "@/lib/data/rounds";
import { formatDate, formatTime } from "@/lib/domain/format";
import { roundKey, roundLabel } from "@/lib/domain/rounds";
import { TeamBadge } from "./match";
import { cx } from "./ui";

type LeagueResult = RoundMatch;

interface Round {
  key: string;
  label: string;
  matches: LeagueResult[];
}

/** Giornate di una competizione nell'ordine del Livescore (numero, poi data). */
function roundsOf(results: LeagueResult[]): Round[] {
  const out: Round[] = [];
  for (const r of results) {
    const label = roundLabel(r);
    let round = out.find((x) => x.label === label);
    if (!round) out.push((round = { key: roundKey(r), label, matches: [] }));
    round.matches.push(r);
  }
  for (const round of out)
    round.matches.sort(
      (a, b) => (a.match_date ?? "9999").localeCompare(b.match_date ?? "9999") || (a.start_time ?? "").localeCompare(b.start_time ?? ""),
    );
  return out;
}

const played = (m: LeagueResult) => m.home_score !== null && m.away_score !== null;

/** La giornata da mostrare all'apertura: l'ultima con almeno un risultato, altrimenti la prima. */
function currentRound(rounds: Round[]): number {
  let last = -1;
  rounds.forEach((r, i) => {
    if (r.matches.some(played)) last = i;
  });
  return Math.max(last, 0);
}

const subscribeHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const readHash = () => decodeURIComponent(window.location.hash.slice(1));

/** Sigla breve per i selettori: "1ª giornata" → "1ª", "Quarti · gara 1" → "Quarti 1". */
const chipLabel = (label: string) => label.replace(/\s*giornata$/i, "").replace(" · gara ", " ");

/** Giocata più di 10 giorni dopo la prima partita della sua giornata: è un recupero. */
function isRecovery(m: LeagueResult, round: Round): boolean {
  const first = round.matches.map((x) => x.match_date).filter((d): d is string => Boolean(d)).sort()[0];
  if (!first || !m.match_date) return false;
  return Date.parse(m.match_date) - Date.parse(first) > 10 * 86_400_000;
}

function ResultRow({ m, recovery }: { m: LeagueResult; recovery: boolean }) {
  const done = played(m);
  const own = m.home_is_own || m.away_is_own;
  const teams = [
    { name: m.home_name, isOwn: m.home_is_own, logo: m.home_team_logo, score: m.home_score, won: done && m.home_score! > m.away_score! },
    { name: m.away_name, isOwn: m.away_is_own, logo: m.away_team_logo, score: m.away_score, won: done && m.away_score! > m.home_score! },
  ];
  // tabellone: una riga per squadra, punteggio a destra (i nomi lunghi hanno tutta la larghezza)
  const body = (
    <>
      <div className="space-y-1.5">
        {teams.map((t, i) => (
          <div key={i} className="flex items-center gap-2.5">
            <TeamBadge name={t.name ?? "?"} own={t.isOwn} logo={t.logo} size={32} />
            <span
              className={cx(
                "min-w-0 flex-1 truncate text-[1.0625rem]",
                t.isOwn ? "font-bold text-primary" : t.won ? "font-semibold text-text" : "text-text/75",
              )}
            >
              {t.name}
            </span>
            {done && <span className={cx("display text-3xl leading-none tabular-nums", t.won ? "text-text" : "text-text/50")}>{t.score}</span>}
          </div>
        ))}
      </div>
      <p className="mt-1.5 truncate text-[0.9375rem] text-muted">
        {[
          m.match_date ? formatDate(m.match_date) : "Data da definire",
          !done && m.start_time ? formatTime(m.start_time) : null,
          !done ? m.venue_name : null,
          done && m.result_approved === false ? "da omologare" : null,
          recovery ? "recupero" : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        {m.href && <span className="float-right text-accent">›</span>}
      </p>
    </>
  );
  const box = cx("giornata-partita", own && "giornata-nostra");
  return (
    <li>
      {m.href ? (
        <Link href={m.href} className={cx(box, "press transition-colors hover:bg-surface-2")}>
          {body}
        </Link>
      ) : (
        <div className={box}>{body}</div>
      )}
    </li>
  );
}

/**
 * Tutte le partite del girone, giornata per giornata (anche tra le altre squadre): per leggere la
 * classifica senza aprire il Livescore. Una scheda per competizione se la stagione ne ha più di una.
 */
export function LeagueRounds({ results, competitions }: { results: LeagueResult[]; competitions: { id: string; name: string }[] }) {
  const comps = competitions.filter((c) => results.some((r) => r.competition_id === c.id));
  // all'apertura la fase più recente con almeno un risultato (o la prima)
  const initialComp = [...comps].reverse().find((c) => results.some((r) => r.competition_id === c.id && played(r))) ?? comps[0];
  // "#5" nell'indirizzo (es. tornando da una partita): apre quella giornata
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  const fromHash = (() => {
    if (!hash) return null;
    for (const c of comps) {
      const index = roundsOf(results.filter((r) => r.competition_id === c.id)).findIndex((r) => r.key === hash);
      if (index >= 0) return { comp: c.id, index };
    }
    return null;
  })();
  const [chosenComp, setCompId] = useState<string | undefined>();
  const compId = chosenComp ?? fromHash?.comp ?? initialComp?.id;
  const rounds = roundsOf(results.filter((r) => r.competition_id === compId));
  const [picked, setPickedState] = useState<{ comp: string | undefined; index: number } | null>(null);
  const setPicked = (p: { comp: string | undefined; index: number }) => {
    setPickedState(p);
    // la giornata scelta resta nell'indirizzo: tornando indietro da una partita si riapre questa
    const key = roundsOf(results.filter((r) => r.competition_id === p.comp))[p.index]?.key;
    if (key) window.history.replaceState(window.history.state, "", `#${encodeURIComponent(key)}`);
  };
  const index = picked && picked.comp === compId ? picked.index : fromHash && fromHash.comp === compId ? fromHash.index : currentRound(rounds);
  const round = rounds[Math.min(index, rounds.length - 1)];
  // la giornata aperta resta in vista, al centro della striscia
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = strip.current;
    const now = row?.children[index] as HTMLElement | undefined;
    if (row && now) row.scrollLeft = now.offsetLeft - row.offsetLeft - (row.clientWidth - now.offsetWidth) / 2;
  }, [index, compId]);
  if (!round) return null;

  return (
    <div className="space-y-3">
      {comps.length > 1 && (
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="linguette">
            {comps.map((c) => (
              <button
                key={c.id}
                onClick={() => setCompId(c.id)}
                aria-pressed={c.id === compId}
                className={cx("rounded-full px-3 py-1 text-sm font-semibold", c.id === compId ? "bg-primary text-primary-ink" : "text-muted")}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="pannello">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button
            onClick={() => setPicked({ comp: compId, index: Math.max(0, index - 1) })}
            disabled={index === 0}
            aria-label="Giornata precedente"
            className="press grid size-11 place-items-center rounded-full border border-border text-xl disabled:opacity-30"
          >
            ‹
          </button>
          <div className="text-center">
            <p className="display text-4xl leading-none">{round.label}</p>
            <p className="text-xs text-muted">
              {round.matches.filter(played).length}/{round.matches.length} risultati
            </p>
          </div>
          <button
            onClick={() => setPicked({ comp: compId, index: Math.min(rounds.length - 1, index + 1) })}
            disabled={index >= rounds.length - 1}
            aria-label="Giornata successiva"
            className="press grid size-11 place-items-center rounded-full border border-border text-xl disabled:opacity-30"
          >
            ›
          </button>
        </div>
        <div className="mb-3">
          <div ref={strip} className="linguette linguette-numeri">
            {rounds.map((r, i) => (
              <button
                key={r.key}
                onClick={() => setPicked({ comp: compId, index: i })}
                aria-pressed={i === index}
                title={r.label}
                className={cx("tabular-nums", !r.matches.every(played) && "opacity-60")}
              >
                {chipLabel(r.label)}
              </button>
            ))}
          </div>
        </div>
        <ul className="grid grid-cols-1 gap-x-12 md:grid-cols-2">
          {round.matches.map((m) => (
            <ResultRow key={m.id} m={m} recovery={isRecovery(m, round)} />
          ))}
        </ul>
      </div>
    </div>
  );
}
