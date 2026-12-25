/** Sezioni della pagina giocatore: andamento, ultime partite, rendimento per contesto, MVP. */
import Link from "next/link";
import type { PlayerGameLine } from "@/lib/data/matches";
import type { MatchView } from "@/lib/data/players";
import { formatDate, formatNumber } from "@/lib/domain/format";
import { contextSplits } from "@/lib/domain/player";
import { Roll } from "./scene/roll";
import { cx } from "./ui";

const pctText = (v: number | null) => (v === null ? "–" : `${formatNumber(v * 100, 0)}%`);

/** Punti partita per partita nella stagione (in ordine di data) con la media. */
export function PointsTrend({ lines, season }: { lines: PlayerGameLine[]; season: string }) {
  const games = lines
    .filter((l) => l.participation === "played" && l.points !== null && l.season_slug === season)
    .sort((a, b) => (a.match_date ?? "").localeCompare(b.match_date ?? ""));
  if (games.length < 3) return null;
  const W = 340;
  const H = 180;
  const pad = { l: 24, r: 12, t: 16, b: 22 };
  const max = Math.max(10, ...games.map((g) => g.points!));
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / (games.length - 1);
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const avg = games.reduce((a, g) => a + g.points!, 0) / games.length;
  const path = games.map((g, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(g.points!).toFixed(1)}`).join(" ");
  const area = `${path} L${x(games.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
  return (
    <figure className="andatura pannello">
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold">Punti, partita per partita</span>
        <span className="text-sm text-muted">
          media <span className="display text-3xl leading-none text-accent">{formatNumber(avg, 1)}</span>
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full max-w-2xl" role="img" aria-label={`Punti nelle ${games.length} partite della stagione ${season}`}>
        <defs>
          <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--sg-accent)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--sg-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, Math.round(max / 2), max].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--sg-border)" strokeWidth="1" />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--sg-muted)">
              {v}
            </text>
          </g>
        ))}
        <line x1={pad.l} x2={W - pad.r} y1={y(avg)} y2={y(avg)} stroke="var(--sg-secondary)" strokeDasharray="4 4" strokeWidth="1" opacity="0.7" />
        <path d={area} fill="url(#trend-fill)" />
        <path className="traccia" pathLength={1} d={path} fill="none" stroke="var(--sg-accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {games.map((g, i) => (
          <circle key={g.id} cx={x(i)} cy={y(g.points!)} r="3.5" fill={g.own_result === "W" ? "var(--sg-win)" : "var(--sg-loss)"}>
            <title>{`${formatDate(g.match_date)} vs ${g.opponent_name}: ${g.points} punti`}</title>
          </circle>
        ))}
      </svg>
      <p className="mt-1 text-sm text-muted">Pallini verdi: vittorie · rossi: sconfitte</p>
    </figure>
  );
}

/** Ultime 5 partite giocate. */
export function RecentForm({ lines }: { lines: PlayerGameLine[] }) {
  const last = lines
    .filter((l) => l.participation === "played")
    .sort((a, b) => (b.match_date ?? "").localeCompare(a.match_date ?? ""))
    .slice(0, 5);
  if (last.length === 0) return null;
  const top = Math.max(1, ...last.map((l) => l.points ?? 0));
  return (
    <ol className="ultime pannello">
      {[...last].reverse().map((l, i) => (
        <li key={l.id} style={{ ["--q" as string]: Math.max(0.04, (l.points ?? 0) / top).toFixed(3), ["--i" as string]: i }} data-esito={l.own_result ?? undefined}>
          <Link href={`/partite/${l.match_id}`} aria-label={`${l.opponent_name}: ${l.points ?? 0} punti, ${l.own_result === "W" ? "vinta" : "persa"}`}>
            <strong className="display">
              <Roll text={l.points ?? "–"} />
            </strong>
            <i aria-hidden />
            <span>{l.opponent_name}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** Rendimento diviso per contesto (casa/trasferta, vittorie/sconfitte, fase). */
export function ContextSplits({ lines }: { lines: PlayerGameLine[] }) {
  const splits = contextSplits(lines);
  if (splits.length === 0) return null;
  return (
    <div className="pannello"><div className="overflow-x-auto overscroll-x-none">
      <table className="stat-table">
        <thead>
          <tr>
            <th>Contesto</th>
            <th>PG</th>
            <th>PTS</th>
            <th>RIM</th>
            <th>AST</th>
            <th>TIRO</th>
            <th>3P</th>
            <th>TL</th>
          </tr>
        </thead>
        <tbody>
          {splits.map((s, i) => (
            <tr key={s.key} className={cx(i > 0 && splits[i - 1].group !== s.group && "[&>td]:border-t [&>td]:border-t-border")}>
              <td>
                <span className="block text-[0.8rem] text-muted">{s.group}</span>
                <span className="font-semibold">{s.label}</span>
              </td>
              <td className="tabular-nums">{s.summary.games}</td>
              <td className="font-semibold tabular-nums">{formatNumber(s.summary.ppg, 1)}</td>
              <td className="tabular-nums">{formatNumber(s.summary.rpg, 1)}</td>
              <td className="tabular-nums">{formatNumber(s.summary.apg, 1)}</td>
              <td className="tabular-nums">{pctText(s.summary.fgPct)}</td>
              <td className="tabular-nums">{pctText(s.summary.fg3Pct)}</td>
              <td className="tabular-nums">{pctText(s.summary.ftPct)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <p className="pannello-piede">Valori a partita; percentuali su tutti i tiri del contesto.</p>
    </div>
  );
}

/** Partite in cui il giocatore è stato MVP. */
export function MvpList({ matches, lines }: { matches: MatchView[]; lines: PlayerGameLine[] }) {
  if (matches.length === 0) return null;
  return (
    <ul className="premi pannello">
      {matches.map((m) => {
        const line = lines.find((l) => l.match_id === m.id);
        return (
          <li key={m.id}>
            <Link href={`/partite/${m.id}`} className="press">
              <strong className="display">{line?.points ?? "MVP"}</strong>
              <span>
                <b>{m.opponent_name}</b>
                {formatDate(m.match_date)}, {m.own_score}-{m.opponent_score}
              </span>
              {line && <span className="premi-dettaglio">{[line.points !== null && "punti", line.reb && `${line.reb} rimbalzi`, line.ast && `${line.ast} assist`].filter(Boolean).join(", ")}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
