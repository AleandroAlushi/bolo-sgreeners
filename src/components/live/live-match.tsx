"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatMinutes, formatPct, ratio } from "@/lib/domain/format";
import {
  clockNow,
  elapsed,
  finalClock,
  formatClock,
  periodLabel,
  periodShort,
  summarize,
  type LiveEvent,
  type LiveRosterEntry,
  type LiveSummary,
} from "@/lib/live/engine";
import { lockedUntil, UNLOCK_HINT_COOKIE } from "@/lib/live/stats-lock-shared";
import { browserClient } from "@/lib/supabase/browser";
import { ReleaseStatsButton, StatsUnlockCard } from "../stats-unlock";
import { Roll } from "../scene/roll";
import { cx } from "../ui";
import { LiveChat } from "./live-chat";

interface LiveGameRow {
  id: string;
  match_id: string;
  status: string;
  period: number;
  periods: number;
  period_seconds: number;
  clock_remaining: number;
  clock_running: boolean;
  clock_updated_at: string;
  roster: unknown;
  chat_open?: boolean;
  finished_at?: string | null;
  stats_released_at?: string | null;
}

const POLL_LIVE_MS = 5000;
const POLL_IDLE_MS = 60000;

/** Oggi o ieri (fuso del telefono): solo allora si continua a cercare una diretta che non c'è ancora. */
function isAroundToday(date: string | null) {
  if (!date) return false;
  const d = new Date(`${date}T12:00:00`);
  const diff = (Date.now() - d.getTime()) / 86400_000;
  return diff > -1 && diff < 1.5;
}

/** Diretta di una partita (dati presi dal sito a bordo campo), aggiornata ogni 5 secondi. */
export function useLiveGame(matchId: string | null, matchDate: string | null) {
  const [game, setGame] = useState<LiveGameRow | null>(null);
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [, tick] = useState(0);

  useEffect(() => {
    if (!matchId) return;
    const db = browserClient();
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      const { data: g } = await db.from("live_games").select("*").eq("match_id", matchId).maybeSingle();
      if (stop) return;
      setGame(g);
      if (g) {
        const { data: ev } = await db.from("live_events").select("id, n, period, clock, team, player_id, kind, made").eq("game_id", g.id).order("n");
        if (!stop) setEvents((ev ?? []) as LiveEvent[]);
      }
      // un controllo all'apertura; poi si continua solo se la diretta c'è (o la partita è oggi).
      // La pagina in background non interroga il database.
      const live = g?.status === "live";
      if (!g && !isAroundToday(matchDate)) return;
      timer = setTimeout(load, document.hidden ? POLL_IDLE_MS : live ? POLL_LIVE_MS : POLL_IDLE_MS);
    };
    void load();
    const onVisible = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        void load();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [matchId, matchDate]);

  // l'orologio scorre anche tra un aggiornamento e l'altro
  useEffect(() => {
    if (!game?.clock_running) return;
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [game?.clock_running]);

  const roster = useMemo(() => (game?.roster ?? []) as LiveRosterEntry[], [game?.roster]);
  const remaining = game ? clockNow(game) : 0;
  const summary = useMemo(() => {
    if (!game) return null;
    const clock = game.status === "live" ? { period: game.period, periods: game.periods, periodSeconds: game.period_seconds, remaining } : finalClock(game.period, game.periods, game.period_seconds);
    return summarize(events, roster, clock);
  }, [game, events, roster, remaining]);
  return { game, events, roster, remaining, summary };
}

export function LiveMatch({ matchId, matchDate, ownName, opponentName, ownIsHome }: { matchId: string; matchDate: string | null; ownName: string; opponentName: string; ownIsHome: boolean }) {
  const { game, roster, remaining, summary: s } = useLiveGame(matchId, matchDate);
  // finita e non ancora sbloccata per tutti: tabellino nascosto a chi non ha la password (components/stats-lock.tsx)
  const [unlocked, setUnlocked] = useState(() => typeof document !== "undefined" && document.cookie.includes(`${UNLOCK_HINT_COOKIE}=1`));
  const [released, setReleased] = useState(false);
  if (!game || !s || game.status === "saved") return null;
  const live = game.status === "live";
  const locked = !live && !released && lockedUntil(game.finished_at, game.stats_released_at) !== null;
  const sides = [
    { name: ownName, score: s.score.own, own: true },
    { name: opponentName, score: s.score.opp, own: false },
  ];
  if (!ownIsHome) sides.reverse();

  return (
    <section className="space-y-4" aria-label="Diretta">
      <div className="tabellone tabellone-diretta">
        <p className="tabellone-info">
          <span className="inline-flex items-center gap-2 font-bold text-white">
          {live ? (
            <>
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-loss opacity-75" />
                <span className="relative inline-flex size-2.5 rounded-full bg-loss" />
              </span>
              In diretta
            </>
          ) : (
            "Finale"
          )}
          </span>
          {live && <span>{periodLabel(game.period, game.periods)}</span>}
          {live && <span className="display tabular-nums">{formatClock(remaining)}</span>}
        </p>
        {sides.map((t) => (
          <div key={t.name} className="tabellone-lato" data-perde={t.score < Math.max(sides[0].score, sides[1].score) || undefined}>
            <strong className="display">
              <Roll text={t.score} />
            </strong>
            <span>{t.name}</span>
          </div>
        ))}
        {live && !game.clock_running && remaining > 0 && remaining < game.period_seconds && <p className="col-span-2 pt-1 text-center text-[0.9375rem] font-semibold">Tempo fermo</p>}
        <Periods s={s} periods={game.periods} ownName={ownName} opponentName={opponentName} />
      </div>

      <LiveChat gameId={game.id} live={live} open={game.chat_open ?? true} />

      <Flow
        s={s}
        ownName={ownName}
        opponentName={opponentName}
        periods={game.periods}
        periodSeconds={game.period_seconds}
        nowT={elapsed(game.period, live ? remaining : 0, game.periods, game.period_seconds)}
      />

      {locked && !unlocked ? (
        <StatsUnlockCard onUnlocked={() => setUnlocked(true)} />
      ) : (
        <>
          {locked && <ReleaseStatsButton onReleased={() => setReleased(true)} />}
          <h3 className="display pt-2 text-4xl leading-none">Tabellino</h3>
          <div className="pannello">
            <LiveBoxScore s={s} roster={roster} />
          </div>

          <Comparison s={s} ownName={ownName} opponentName={opponentName} />
        </>
      )}
    </section>
  );
}

function Periods({ s, periods, ownName, opponentName }: { s: LiveSummary; periods: number; ownName: string; opponentName: string }) {
  return (
    <div className="col-span-2 mt-2 overflow-x-auto overscroll-x-none border-t border-white/15 pt-2">
      <table className="w-full tabular-nums">
        <thead>
          <tr className="text-sm text-[#abc7b8]">
            <th className="text-left font-semibold" />
            {s.periods.map((_, i) => (
              <th key={i} className="px-2 font-semibold">
                {periodShort(i + 1, periods)}
              </th>
            ))}
            <th className="px-2 font-semibold">Tot</th>
          </tr>
        </thead>
        <tbody>
          {(["own", "opp"] as const).map((k) => (
            <tr key={k}>
              <td className={cx("max-w-[8rem] truncate text-left text-[0.9375rem] font-semibold", k === "own" && "text-[#ffa347]")}>{k === "own" ? ownName : opponentName}</td>
              {s.periods.map((p, i) => (
                <td key={i} className="display px-2 text-center text-2xl leading-none">
                  {p[k]}
                </td>
              ))}
              <td className="display px-2 text-center text-2xl leading-none text-[#ffa347]">{s.score[k]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Andamento del punteggio (come il grafico di Easy Stats), con le linee di fine periodo. */
function Flow({
  s,
  ownName,
  opponentName,
  periods,
  periodSeconds,
  nowT,
}: {
  s: LiveSummary;
  ownName: string;
  opponentName: string;
  periods: number;
  periodSeconds: number;
  /** secondi di gioco trascorsi adesso (o a fine partita) */
  nowT: number;
}) {
  if (s.timeline.length < 2) return null;
  const W = 340;
  const H = 200;
  const pad = { l: 26, r: 10, t: 12, b: 24 };
  const byTime = s.usesClock && s.timeline.every((p) => p.t !== null);
  const xs = s.timeline.map((p) => (byTime ? p.t! : p.i));
  // asse del tempo fino al minuto in corso (almeno 3 minuti): il grafico si allarga con la partita
  const maxX = byTime ? Math.max(180, nowT, ...xs) : Math.max(1, ...xs);
  const periodEnds = byTime ? Array.from({ length: periods - 1 }, (_, i) => (i + 1) * periodSeconds).filter((t) => t < maxX) : [];
  const maxY = Math.max(10, ...s.timeline.map((p) => Math.max(p.own, p.opp)));
  const x = (v: number) => pad.l + (v / maxX) * (W - pad.l - pad.r);
  const y = (v: number) => H - pad.b - (v / maxY) * (H - pad.t - pad.b);
  const path = (k: "own" | "opp") =>
    s.timeline.map((p, i) => `${i ? "L" : "M"}${x(xs[i]).toFixed(1)},${y(p[k]).toFixed(1)}`).join(" ");
  const lead = s.score.own - s.score.opp;
  return (
    <div className="pannello">
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-end">
        <h3 className="display text-4xl leading-none">Andamento</h3>
        {lead !== 0 && <span className="display text-4xl leading-none text-accent">{lead > 0 ? `+${lead}` : lead}</span>}
        <p className="col-span-2 flex flex-wrap gap-x-4 font-bold">
          <span className="text-accent">{ownName}</span>
          <span className="text-secondary">{opponentName}</span>
        </p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full max-w-2xl" role="img" aria-label="Andamento del punteggio">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={pad.l} x2={W - pad.r} y1={y(maxY * f)} y2={y(maxY * f)} stroke="currentColor" className="text-border" strokeDasharray="2 4" />
        ))}
        {[0.5, 1].map((f) => (
          <text key={f} x={pad.l - 6} y={y(maxY * f) + 4} textAnchor="end" className="fill-current text-[12px] text-muted">
            {Math.round(maxY * f)}
          </text>
        ))}
        {periodEnds.map((t, i) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={pad.t} y2={H - pad.b} stroke="currentColor" className="text-border" />
            <text x={x(t) - 4} y={H - 6} textAnchor="end" className="fill-current text-[12px] text-muted">
              {periodShort(i + 1, periods)}
            </text>
          </g>
        ))}
        <path d={path("opp")} fill="none" stroke="var(--sg-secondary)" strokeWidth={2} strokeLinejoin="round" />
        <path d={path("own")} fill="none" stroke="var(--campo-arancio)" strokeWidth={3} strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function LiveBoxScore({ s, roster }: { s: LiveSummary; roster: LiveRosterEntry[] }) {
  const rows = roster
    .map((r) => ({ r, l: s.players.get(r.player_id)! }))
    .filter((x) => x.l && (x.l.entered || x.l.points || x.l.reb || x.l.pf))
    .sort((a, b) => (b.l.points ?? 0) - (a.l.points ?? 0));
  const cols: { label: string; v: (l: (typeof rows)[number]["l"]) => string }[] = [
    ...(s.usesClock ? [{ label: "MIN", v: (l: (typeof rows)[number]["l"]) => formatMinutes(l.minutes ?? 0) }] : []),
    { label: "PTS", v: (l) => String(l.points) },
    { label: "TIRI", v: (l) => `${l.fgm}/${l.fga}` },
    { label: "3P", v: (l) => `${l.fg3m}/${l.fg3a}` },
    { label: "TL", v: (l) => `${l.ftm}/${l.fta}` },
    { label: "RIM", v: (l) => String(l.reb) },
    { label: "AST", v: (l) => String(l.ast) },
    { label: "REC", v: (l) => String(l.stl) },
    { label: "PP", v: (l) => String(l.tov) },
    { label: "STP", v: (l) => String(l.blk) },
    { label: "F", v: (l) => String(l.pf) },
    { label: "+/-", v: (l) => ((l.plus_minus ?? 0) > 0 ? `+${l.plus_minus}` : String(l.plus_minus ?? 0)) },
  ];
  if (rows.length === 0) return <p className="text-muted">Le statistiche dei giocatori compariranno qui.</p>;
  return (
    <div className="overflow-x-auto overscroll-x-none">
      <table className="stat-table">
        <thead>
          <tr>
            <th>Giocatore</th>
            {cols.map((c) => (
              <th key={c.label}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ r, l }) => (
            <tr key={r.player_id}>
              <td className="whitespace-nowrap font-semibold">
                {l.onCourt && <span className="mr-1.5 inline-block size-1.5 rounded-full bg-accent align-middle" title="In campo" />}
                <span className="text-muted">#{r.jersey}</span> {r.name}
              </td>
              {cols.map((c) => (
                <td key={c.label} className={cx("tabular-nums", c.label === "PTS" && "font-semibold text-text")}>
                  {c.v(l)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Comparison({ s, ownName, opponentName }: { s: LiveSummary; ownName: string; opponentName: string }) {
  const rows: { label: string; own: number; opp: number; text?: [string, string] }[] = [
    { label: "Tiri", own: ratio(s.own.fgm, s.own.fga) ?? 0, opp: ratio(s.opponent.fgm, s.opponent.fga) ?? 0, text: [`${s.own.fgm}/${s.own.fga} (${formatPct(ratio(s.own.fgm, s.own.fga))})`, `${s.opponent.fgm}/${s.opponent.fga} (${formatPct(ratio(s.opponent.fgm, s.opponent.fga))})`] },
    { label: "Triple", own: s.own.fg3m ?? 0, opp: s.opponent.fg3m ?? 0, text: [`${s.own.fg3m}/${s.own.fg3a}`, `${s.opponent.fg3m}/${s.opponent.fg3a}`] },
    { label: "Tiri liberi", own: s.own.ftm ?? 0, opp: s.opponent.ftm ?? 0, text: [`${s.own.ftm}/${s.own.fta}`, `${s.opponent.ftm}/${s.opponent.fta}`] },
    { label: "Rimbalzi", own: s.own.reb ?? 0, opp: s.opponent.reb ?? 0 },
    { label: "Assist", own: s.own.ast ?? 0, opp: s.opponent.ast ?? 0 },
    { label: "Recuperi", own: s.own.stl ?? 0, opp: s.opponent.stl ?? 0 },
    { label: "Palle perse", own: s.own.tov ?? 0, opp: s.opponent.tov ?? 0 },
    { label: "Stoppate", own: s.own.blk ?? 0, opp: s.opponent.blk ?? 0 },
    { label: "Falli", own: s.own.pf ?? 0, opp: s.opponent.pf ?? 0 },
  ];
  return (
    <div className="pannello">
      <p className="duello-nomi">
        <span>{ownName}</span>
        <span>{opponentName}</span>
      </p>
      <ul className="duello">
        {rows.map((r) => {
          const top = Math.max(r.own, r.opp) || 1;
          return (
            <li key={r.label} data-nostro={r.own >= r.opp || undefined}>
              <strong className="display">{r.text?.[0] ?? r.own}</strong>
              <span>{r.label}</span>
              <strong className="display">{r.text?.[1] ?? r.opp}</strong>
              <i style={{ ["--q" as string]: r.own / top }} />
              <i style={{ ["--q" as string]: r.opp / top }} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Striscia in home quando c'è una partita in diretta (solo il giorno della partita). */
export function LiveBanner({ matchId, matchDate, ownName, opponentName }: { matchId: string; matchDate: string | null; ownName: string; opponentName: string }) {
  const { game, remaining, summary: s } = useLiveGame(matchId, matchDate);
  if (!game || !s || game.status !== "live") return null;
  return (
    <Link href={`/partite/${matchId}`} className="striscia-diretta">
      <span className="relative flex size-2.5 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-loss opacity-75" />
        <span className="relative inline-flex size-2.5 rounded-full bg-loss" />
      </span>
      <span className="min-w-0 flex-1 truncate font-bold">
        {ownName} <span className="display px-1 align-[-0.12em] text-3xl leading-none tabular-nums text-[#ffa347]">{s.score.own}–{s.score.opp}</span> {opponentName}
      </span>
      <span className="shrink-0 font-semibold tabular-nums">
        {periodShort(game.period, game.periods)} {formatClock(remaining)}
      </span>
    </Link>
  );
}
