/** Sezioni della pagina giocatore: andamento, ultime partite, rendimento per contesto, MVP. */
import { Fragment } from "react";
import Link from "next/link";
import type { PlayerGameLine } from "@/lib/data/matches";
import type { MatchView } from "@/lib/data/players";
import { PointsChart } from "./points-chart";
import { ScrollX } from "./scroll-x";
import { formatDate, formatNumber, syllables } from "@/lib/domain/format";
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
  const avg = games.reduce((a, g) => a + g.points!, 0) / games.length;
  return (
    <figure className="andatura pannello">
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold">Punti, partita per partita</span>
        <span className="text-sm text-muted">
          media <span className="display text-3xl leading-none text-accent">{formatNumber(avg, 1)}</span>
        </span>
      </figcaption>
      <PointsChart
        games={games.map((g) => ({ id: g.id!, points: g.points!, won: g.own_result === "W", title: `${formatDate(g.match_date)} vs ${g.opponent_name}: ${g.points} punti` }))}
        label={`Punti nelle ${games.length} partite della stagione ${season}`}
      />
      <p className="mt-1 text-sm text-muted">Pallini verdi: vittorie · rossi: sconfitte</p>
    </figure>
  );
}

/** Ultime 5 partite giocate. */
export function RecentForm({ lines, names = {} }: { lines: PlayerGameLine[]; names?: Record<string, string> }) {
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
            <span>
              {/* ogni parola è un blocco: va a capo intera, e si divide in sillabe solo se da sola non ci sta */}
              {(names[l.opponent_id ?? ""] ?? l.opponent_name ?? "").split(" ").map((w, k) => (
                <Fragment key={k}>
                  {k > 0 && " "}
                  <span className="inline-block max-w-full">{syllables(w)}</span>
                </Fragment>
              ))}
            </span>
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
    <div className="pannello">
      <ScrollX>
      <table className="stat-table">
        <thead>
          <tr>
            <th>Contesto</th>
            <th>PG</th>
            <th>PTS</th>
            <th>RT</th>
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
                <span className="block text-xs text-muted">{s.group}</span>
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
      </ScrollX>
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
