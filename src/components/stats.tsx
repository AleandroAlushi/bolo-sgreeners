/** Tabelle statistiche: box score, confronto squadre, totali giocatore, leaderboard. */
import Link from "next/link";
import type { ReactNode } from "react";
import type { PlayerGameLine, TeamMatchStats } from "@/lib/data/matches";
import { formatMadeAttempted, formatMinutes, formatNumber, formatPct, formatSigned, initialName, ratio } from "@/lib/domain/format";
import { publicMediaUrl } from "@/lib/media";
import { STAT_INFO, STAT_INFO_BY_KEY, gameScore, lineEff } from "@/lib/domain/advanced";
import { buildLeaderboard, PER_30_MIN_MINUTES, per30, per30Minutes, thresholdLabel, type StatDefinition, type TotalsRow } from "@/lib/domain/stats";
import { PlayerAvatar } from "./player";
import { SortableTable, type SortColumn, type SortRow } from "./sortable-table";
import { Figure } from "./scene/figure";
import { Roll } from "./scene/roll";
import { StatInfo } from "./stat-info";
import { cx } from "./ui";

type NumLike = number | null | undefined;
type LineLike = Pick<PlayerGameLine, "minutes" | "points" | "fgm" | "fga" | "fg2m" | "fg2a" | "fg3m" | "fg3a" | "ftm" | "fta" | "oreb" | "dreb" | "reb" | "ast" | "stl" | "tov" | "blk" | "pf" | "plus_minus">;

interface Column {
  key: string;
  label: string;
  title: string;
  /** presenza del dato (le colonne senza valori non si mostrano) */
  value: (l: Partial<LineLike>) => NumLike;
  render: (l: Partial<LineLike>) => string;
  /** valore per ordinare la colonna */
  sort: (l: Partial<LineLike>) => number | null;
  better: "high" | "low";
  strong?: boolean;
  info?: { title: string; text: string };
}

const asNum = (v: NumLike) => (typeof v === "number" ? v : null);


const pairCol = (key: string, label: string, title: string, m: keyof LineLike, a: keyof LineLike): Column => ({
  key,
  label,
  title,
  value: (l) => l[a] as NumLike,
  render: (l) => formatMadeAttempted(l[m] as NumLike, l[a] as NumLike),
  // prima chi ne ha segnati di più; a parità, chi ne ha tentati meno
  sort: (l) => {
    const made = asNum(l[m] as NumLike);
    return made === null ? null : made - (asNum(l[a] as NumLike) ?? 0) / 1000;
  },
  better: "high",
});
const numCol = (key: keyof LineLike, label: string, title: string, opts: { signed?: boolean; better?: "high" | "low"; strong?: boolean } = {}): Column => ({
  key,
  label,
  title,
  value: (l) => l[key] as NumLike,
  render: (l) => (opts.signed ? formatSigned(l[key] as NumLike) : formatNumber(l[key] as NumLike, Number.isInteger(l[key] ?? 0) ? 0 : 1)),
  sort: (l) => asNum(l[key] as NumLike),
  better: opts.better ?? "high",
  strong: opts.strong,
});

const pctCol = (key: string, label: string, title: string, m: keyof LineLike, a: keyof LineLike): Column => ({
  key,
  label,
  title,
  value: (l) => l[a] as NumLike,
  render: (l) => formatPct(ratio(l[m] as NumLike, l[a] as NumLike)),
  sort: (l) => asNum(ratio(l[m] as NumLike, l[a] as NumLike)),
  better: "high",
});

/**
 * Ordine delle colonne (uguale in partita e nelle statistiche generali): minuti, punti, tiri dal
 * campo e %, da 3 e %, liberi e %, rimbalzi offensivi e difensivi, assist, recuperi, stoppate,
 * perse, falli, +/-. Il totale rimbalzi compare solo dove manca il dettaglio RO/RD.
 */
const BOX_COLUMNS: Column[] = [
  { ...numCol("minutes", "MIN", "Minuti giocati (minuti:secondi)"), render: (l) => formatMinutes(l.minutes) },
  numCol("points", "PTS", "Punti", { strong: true }),
  pairCol("fg", "TIRI", "Tiri dal campo (realizzati/tentati)", "fgm", "fga"),
  pctCol("fgp", "TIRI%", "% tiri dal campo", "fgm", "fga"),
  pairCol("fg3", "3P", "Tiri da 3 (realizzati/tentati)", "fg3m", "fg3a"),
  pctCol("fg3p", "3P%", "% tiri da 3", "fg3m", "fg3a"),
  pairCol("ft", "TL", "Tiri liberi (realizzati/tentati)", "ftm", "fta"),
  pctCol("ftp", "TL%", "% tiri liberi", "ftm", "fta"),
  numCol("oreb", "RO", "Rimbalzi offensivi"),
  numCol("dreb", "RD", "Rimbalzi difensivi"),
  numCol("reb", "RT", "Rimbalzi totali"),
  numCol("ast", "AST", "Assist"),
  numCol("stl", "REC", "Palle recuperate"),
  numCol("blk", "STP", "Stoppate"),
  numCol("tov", "PP", "Palle perse", { better: "low" }),
  numCol("pf", "F", "Falli", { better: "low" }),
  numCol("plus_minus", "+/-", "Plus/minus", { signed: true }),
  {
    key: "eff",
    label: "EFF",
    title: "Efficiency",
    value: (l) => lineEff(l),
    render: (l) => formatNumber(lineEff(l)),
    sort: (l) => lineEff(l),
    better: "high",
    info: STAT_INFO.EFF,
  },
  {
    key: "gmsc",
    label: "GmSc",
    title: "Game Score",
    value: (l) => gameScore(l),
    render: (l) => formatNumber(gameScore(l), 1),
    sort: (l) => gameScore(l),
    better: "high",
    strong: true,
    info: STAT_INFO.GmSc,
  },
];

const sortColumns = (cols: Column[]): SortColumn[] => cols.map(({ key, label, title, better, strong, info }) => ({ key, label, title, better, strong, info }));
const lineRow = (cols: Column[], key: string, head: ReactNode, l: Partial<LineLike>): SortRow => ({
  key,
  head,
  cells: cols.map((c) => c.render(l)),
  values: cols.map((c) => c.sort(l)),
});

/** Colonne con almeno un valore; il totale rimbalzi solo se mancano offensivi e difensivi. */
function presentColumns(lines: Partial<LineLike>[]): Column[] {
  const has = (c: Column) => lines.some((l) => c.value(l) !== null && c.value(l) !== undefined);
  const split = BOX_COLUMNS.filter((c) => c.key === "oreb" || c.key === "dreb").some(has);
  return BOX_COLUMNS.filter((c) => has(c) && !(c.key === "reb" && split));
}

function sumLines(lines: Partial<LineLike>[]): Partial<LineLike> {
  const out: Record<string, number | null> = {};
  for (const k of ["minutes", "points", "fgm", "fga", "fg2m", "fg2a", "fg3m", "fg3a", "ftm", "fta", "oreb", "dreb", "reb", "ast", "stl", "tov", "blk", "pf"] as const) {
    const vals = lines.map((l) => l[k]).filter((v): v is number => typeof v === "number");
    out[k] = vals.length ? vals.reduce((a, b) => a + b, 0) : null;
  }
  return out as Partial<LineLike>;
}

export function BoxScore({ lines, teamTotals }: { lines: PlayerGameLine[]; teamTotals?: TeamMatchStats | null }) {
  const played = lines.filter((l) => l.participation === "played");
  const dnp = lines.filter((l) => l.participation === "dnp");
  const columns = presentColumns(played);
  const totals: Partial<LineLike> = teamTotals
    ? { ...teamTotals, fg2m: teamTotals.fgm !== null && teamTotals.fg3m !== null ? teamTotals.fgm - teamTotals.fg3m : null, fg2a: teamTotals.fga !== null && teamTotals.fg3a !== null ? teamTotals.fga - teamTotals.fg3a : null, minutes: null, plus_minus: null }
    : { ...sumLines(played), minutes: null };

  const rows = played.map((l, i) =>
    lineRow(
      columns,
      l.id ?? `riga-${i}`,
      l.player_slug ? (
        <Link href={`/giocatori/${l.player_slug}`} className="flex items-center gap-2 hover:text-primary">
          <span className="w-6 text-right text-xs text-muted tabular-nums">{l.jersey_number ?? ""}</span>
          <span className="truncate font-semibold md:hidden">{initialName(l.player_name ?? "")}</span>
          <span className="hidden truncate font-semibold md:block">{l.player_name}</span>
        </Link>
      ) : (
        <span className="flex items-center gap-2 text-muted" title="Riga non attribuita a un giocatore">
          <span className="w-6" />
          <span className="truncate italic">{l.raw_name} (n.a.)</span>
        </span>
      ),
      l,
    ),
  );

  return (
    <div>
      <SortableTable
        columns={sortColumns(columns)}
        rows={rows}
        firstHeader="Giocatore"
        headClassName="max-w-[11rem]"
        inCard
        footer={{ head: "Totale squadra", cells: columns.map((c) => (c.key === "minutes" || c.key === "plus_minus" ? "" : c.render(totals))) }}
      />
      {dnp.length > 0 && (
        <p className="border-t border-border/60 px-3 py-2.5 text-xs text-muted">
          Non entrati: {dnp.map((l) => l.player_name ?? l.raw_name).join(", ")}
        </p>
      )}
    </div>
  );
}

/** Confronto statistiche di squadra (barre). */
export function TeamComparison({ own, opponent, ownName, opponentName }: { own: TeamMatchStats; opponent: TeamMatchStats; ownName: string; opponentName: string }) {
  // lower: statistica negativa (perse, falli), la barra verde va a chi ne ha di meno
  const all: { label: string; a: NumLike; b: NumLike; text?: (s: TeamMatchStats) => string; lower?: boolean }[] = [
    { label: "Tiri dal campo", a: ratio(own.fgm, own.fga), b: ratio(opponent.fgm, opponent.fga), text: (s) => `${formatMadeAttempted(s.fgm, s.fga)} · ${formatPct(ratio(s.fgm, s.fga), 0)}` },
    { label: "Tiri da 3", a: ratio(own.fg3m, own.fg3a), b: ratio(opponent.fg3m, opponent.fg3a), text: (s) => `${formatMadeAttempted(s.fg3m, s.fg3a)} · ${formatPct(ratio(s.fg3m, s.fg3a), 0)}` },
    { label: "Tiri liberi", a: ratio(own.ftm, own.fta), b: ratio(opponent.ftm, opponent.fta), text: (s) => `${formatMadeAttempted(s.ftm, s.fta)} · ${formatPct(ratio(s.ftm, s.fta), 0)}` },
    // il totale rimbalzi solo se manca il dettaglio offensivi/difensivi
    ...(own.oreb === null && own.dreb === null ? [{ label: "Rimbalzi", a: own.reb, b: opponent.reb }] : []),
    { label: "Rimbalzi offensivi", a: own.oreb, b: opponent.oreb },
    { label: "Rimbalzi difensivi", a: own.dreb, b: opponent.dreb },
    { label: "Assist", a: own.ast, b: opponent.ast },
    { label: "Palle recuperate", a: own.stl, b: opponent.stl },
    { label: "Stoppate", a: own.blk, b: opponent.blk },
    { label: "Palle perse", a: own.tov, b: opponent.tov, lower: true },
    { label: "Falli", a: own.pf, b: opponent.pf, lower: true },
  ];
  // Nei box score Easy Stats assist e recuperi degli avversari quasi mai vengono registrati:
  // uno 0 avversario in queste voci non è confrontabile e la riga viene omessa.
  const untrackedForOpponent = new Set(["Assist", "Palle recuperate"]);
  const rows = all.filter(
    (r) => r.a !== null && r.a !== undefined && r.b !== null && r.b !== undefined && !(untrackedForOpponent.has(r.label) && r.b === 0),
  );
  if (rows.length === 0) return null;
  return (
    <div>
      <div className="duello-nomi">
        <span>{ownName}</span>
        <span>{opponentName}</span>
      </div>
      <ul className="duello">
        {rows.map((r) => {
          const a = r.a ?? 0;
          const b = r.b ?? 0;
          const top = Math.max(a, b, 0.0001);
          const better = a === b ? "pari" : (r.lower ? a < b : a > b) ? "a" : "b";
          return (
            <li key={r.label} data-meglio={better}>
              <strong className="display tabular-nums">{r.text ? r.text(own) : formatNumber(r.a)}</strong>
              <span>{r.label}</span>
              <strong className="display tabular-nums">{r.text ? r.text(opponent) : formatNumber(r.b)}</strong>
              <i aria-hidden style={{ ["--q" as string]: (a / top).toFixed(3) }} />
              <i aria-hidden style={{ ["--q" as string]: (b / top).toFixed(3) }} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export interface PlayerRef {
  id: string;
  slug: string;
  display_name: string;
  photo_path?: string | null;
  avatar_crop?: unknown;
}

/** Cognome (o nome intero se è una parola sola): per le schede strette. */
const surname = (name: string) => name.split(" ").slice(1).join(" ") || name;

/** Un elenco di voci: chi è primo e con quanto; toccando la riga si aprono gli altri. */
export function LeaderList({ defs, rows, players, limit = 5, name = "voci", busts = 0 }: { defs: StatDefinition[]; rows: TotalsRow[]; players: PlayerRef[]; limit?: number; name?: string; /** quante righe, dalla prima, mostrano il mezzo busto invece della caricatura */ busts?: number }) {
  return (
    <div className="capi pannello">
      {defs.map((def, at) => {
        const entries = buildLeaderboard(def, rows, limit).flatMap((e) => {
          const p = players.find((x) => x.id === e.playerId);
          return p ? [{ ...e, p }] : [];
        });
        const top = entries[0];
        if (!top) return null;
        const threshold = thresholdLabel(def);
        const peers = entries.filter((e) => e.rank === 1);
        const best = Math.max(...entries.map((e) => Math.abs(e.value)), 0.0001);
        return (
          <details key={def.key} name={name} data-busto={at < busts ? "" : undefined} data-solo={busts > 0 && at >= busts ? "" : undefined}>
            <summary>
              {at < busts ? (
                <span className="capi-busto">
                  <Figure key={top.p.slug} slug={top.p.slug} name={top.p.display_name} photo={publicMediaUrl(top.p.photo_path)} />
                </span>
              ) : busts > 0 ? null : (
                <PlayerAvatar name={top.p.display_name} photoPath={top.p.photo_path} crop={top.p.avatar_crop} size={52} decorative />
              )}
              <span className="capi-chi">
                <span>{def.label}</span>
                <b>{peers.length > 1 ? peers.map((e) => surname(e.p.display_name)).join(", ") : top.p.display_name}</b>
              </span>
              <strong className="display">
                <Roll text={top.display} />
              </strong>
            </summary>
            <ol>
              {entries.map((e, i) => (
                <li key={e.playerId} style={{ ["--q" as string]: Math.max(0.03, Math.abs(e.value) / best).toFixed(3), ["--i" as string]: i }}>
                  <Link href={`/giocatori/${e.p.slug}`}>
                    <span className="tabular-nums">{e.rank}</span>
                    <b>{e.p.display_name}</b>
                    {e.detail && <small>{e.detail}</small>}
                    <strong className="display tabular-nums">{e.display}</strong>
                  </Link>
                </li>
              ))}
            </ol>
            {(threshold || STAT_INFO_BY_KEY[def.key]) && (
              <p className="capi-nota">
                {threshold}
                {STAT_INFO_BY_KEY[def.key] && <StatInfo info={STAT_INFO[STAT_INFO_BY_KEY[def.key]]} label={def.short_label} />}
              </p>
            )}
          </details>
        );
      })}
    </div>
  );
}

type TotalsLike = TotalsRow & { label?: string; href?: string | null; sublabel?: string | null };

const avg = (row: TotalsRow, col: string) => {
  const total = row[col];
  const games = row[`${col}_games`];
  return typeof total === "number" && typeof games === "number" && games > 0 ? total / games : null;
};
const num = (row: TotalsRow, col: string) => (typeof row[col] === "number" ? (row[col] as number) : null);

type StatColumn = {
  label: string;
  title: string;
  render: (r: TotalsRow) => string;
  present: (r: TotalsRow) => boolean;
  /** valore per ordinare la colonna */
  sort: (r: TotalsRow) => number | null;
  better?: "high" | "low";
  strong?: boolean;
};

/** Modo della tabella: totali e medie a partita, oppure valori per 30 minuti. */
export type TotalsMode = "totali" | "per30";

const pct = (label: string, title: string, m: string, a: string): StatColumn => ({
  label,
  title,
  render: (r) => formatPct(ratio(num(r, m), num(r, a))),
  present: (r) => num(r, a) !== null,
  sort: (r) => ratio(num(r, m), num(r, a)),
});
const fgPct = pct("TIRI%", "% tiri dal campo", "fgm", "fga");
const fg3Pct = pct("3P%", "% da 3", "fg3m", "fg3a");
const ftPct = pct("TL%", "% tiri liberi", "ftm", "fta");
const pair = (label: string, title: string, m: string, a: string): StatColumn => ({
  label,
  title,
  render: (r) => formatMadeAttempted(num(r, m), num(r, a)),
  present: (r) => num(r, a) !== null,
  sort: (r) => {
    const made = num(r, m);
    return made === null ? null : made - (num(r, a) ?? 0) / 100000;
  },
});
const count = (col: string, label: string, title: string, better: "high" | "low" = "high"): StatColumn => ({
  label,
  title,
  render: (r) => formatNumber(num(r, col)),
  present: (r) => num(r, col) !== null,
  sort: (r) => num(r, col),
  better,
});
const games: StatColumn = { label: "PG", title: "Partite giocate", render: (r) => formatNumber(num(r, "games")), present: () => true, sort: (r) => num(r, "games") };
/** Il totale rimbalzi compare solo se nessuna riga ha offensivi o difensivi. */
const onlyIfNoSplit = (c: StatColumn, rows: TotalsRow[]) => c.label !== "RT" || !rows.some((r) => num(r, "oreb") !== null || num(r, "dreb") !== null);

const p30 = (col: string, label: string, title: string, opts: { strong?: boolean; better?: "high" | "low" } = {}): StatColumn => ({
  label,
  title: `${title} per 30 minuti`,
  render: (r) => {
    const v = per30(r, col);
    const text = formatNumber(v, 1);
    return col === "plus_minus" && v !== null && v > 0 ? `+${text}` : text;
  },
  present: (r) => per30(r, col) !== null,
  sort: (r) => per30(r, col),
  ...opts,
});

/** Colonne per 30 minuti: stesso ordine della tabella dei totali, normalizzate sui minuti. */
const per30Cols: StatColumn[] = [
  games,
  { label: "MIN", title: "Minuti totali (partite con i minuti registrati)", render: (r) => formatNumber(num(r, "minutes")), present: (r) => num(r, "minutes") !== null, sort: (r) => num(r, "minutes") },
  { label: "MPG", title: "Minuti a partita (minuti:secondi)", render: (r) => formatMinutes(avg(r, "minutes")), present: (r) => avg(r, "minutes") !== null, sort: (r) => avg(r, "minutes") },
  p30("points", "PTS", "Punti", { strong: true }),
  p30("fgm", "TIRI", "Tiri dal campo segnati"),
  fgPct,
  p30("fg3m", "3P", "Triple segnate"),
  fg3Pct,
  p30("ftm", "TL", "Tiri liberi segnati"),
  ftPct,
  p30("oreb", "RO", "Rimbalzi offensivi"),
  p30("dreb", "RD", "Rimbalzi difensivi"),
  p30("reb", "RT", "Rimbalzi"),
  p30("ast", "AST", "Assist"),
  p30("stl", "REC", "Palle recuperate"),
  p30("blk", "STP", "Stoppate"),
  p30("tov", "PP", "Palle perse", { better: "low" }),
  p30("pf", "F", "Falli", { better: "low" }),
  p30("plus_minus", "+/-", "Plus/minus"),
  p30("eff", "EFF", "Efficiency", { strong: true }),
];

/** Colonne dei totali: stesso ordine del box score della partita (con partite e media punti). */
const totalCols: StatColumn[] = [
  games,
  { label: "MIN", title: "Minuti totali (partite con i minuti registrati)", render: (r) => formatNumber(num(r, "minutes")), present: (r) => num(r, "minutes") !== null, sort: (r) => num(r, "minutes") },
  { label: "MPG", title: "Minuti a partita (minuti:secondi)", render: (r) => formatMinutes(avg(r, "minutes")), present: (r) => avg(r, "minutes") !== null, sort: (r) => avg(r, "minutes") },
  { label: "PTS", title: "Punti totali", render: (r) => formatNumber(num(r, "points")), present: (r) => num(r, "points") !== null, sort: (r) => num(r, "points"), strong: true },
  { label: "PPG", title: "Media punti", render: (r) => formatNumber(avg(r, "points"), 1), present: (r) => avg(r, "points") !== null, sort: (r) => avg(r, "points"), strong: true },
  pair("TIRI", "Tiri dal campo realizzati/tentati", "fgm", "fga"),
  fgPct,
  pair("3P", "Triple realizzate/tentate", "fg3m", "fg3a"),
  fg3Pct,
  pair("TL", "Tiri liberi realizzati/tentati", "ftm", "fta"),
  ftPct,
  count("oreb", "RO", "Rimbalzi offensivi"),
  count("dreb", "RD", "Rimbalzi difensivi"),
  count("reb", "RT", "Rimbalzi totali"),
  count("ast", "AST", "Assist"),
  count("stl", "REC", "Palle recuperate"),
  count("blk", "STP", "Stoppate"),
  count("tov", "PP", "Palle perse", "low"),
  count("pf", "F", "Falli", "low"),
  { label: "+/-", title: "Plus/minus", render: (r) => formatSigned(num(r, "plus_minus")), present: (r) => (num(r, "plus_minus_games") ?? 0) > 0, sort: (r) => num(r, "plus_minus") },
  { label: "EFF", title: "Efficiency totale", render: (r) => formatNumber(num(r, "eff")), present: (r) => (num(r, "eff_games") ?? 0) > 0, sort: (r) => num(r, "eff") },
  { label: "EFF/G", title: "Efficiency a partita", render: (r) => formatNumber(avg(r, "eff"), 1), present: (r) => avg(r, "eff") !== null, sort: (r) => avg(r, "eff"), strong: true },
  { label: "PER", title: "Player Efficiency Rating", render: (r) => formatNumber(num(r, "per"), 1), present: (r) => num(r, "per") !== null, sort: (r) => num(r, "per"), strong: true },
];

/** Pochi minuti: il valore per 30' esiste ma è poco indicativo. */
const fewMinutes = (r: TotalsRow) => (per30Minutes(r, "points") ?? 0) < PER_30_MIN_MINUTES;

/** Tabella dei totali e delle medie (per stagione, fase o carriera), o dei valori per 30 minuti. */
export function TotalsTable({
  rows,
  firstHeader,
  totalRow,
  mode = "totali",
}: {
  rows: TotalsLike[];
  firstHeader: string;
  totalRow?: TotalsLike | null;
  mode?: TotalsMode;
}) {
  const cols = mode === "per30" ? per30Cols : totalCols;
  const visible = cols.filter((c) => rows.some(c.present) && onlyIfNoSplit(c, rows));
  const dim = (r: TotalsRow) => mode === "per30" && fewMinutes(r);
  return (
    <SortableTable
      columns={visible.map((c) => ({ key: c.label, label: c.label, title: c.title, better: c.better ?? "high", strong: c.strong, info: STAT_INFO[mode === "per30" && c.label === "EFF" ? "EFF/30" : c.label] }))}
      firstHeader={firstHeader}
      rows={rows.map((r, i) => ({
        key: `${r.label}-${i}`,
        head: (
          <>
            {r.href ? (
              <Link href={r.href} className="block truncate font-semibold hover:text-primary">
                {r.label}
              </Link>
            ) : (
              <span className="block truncate font-semibold">{r.label}</span>
            )}
            {r.sublabel && <span className="block truncate text-[0.8125rem] text-muted">{r.sublabel}</span>}
          </>
        ),
        cells: visible.map((c) => c.render(r)),
        values: visible.map((c) => c.sort(r)),
        // pochi minuti: valori per 30' poco indicativi, restano sotto quando si ordina
        demote: dim(r),
        className: cx(dim(r) && "text-muted [&_td]:opacity-70"),
        title: dim(r) ? `Meno di ${PER_30_MIN_MINUTES} minuti in campo: valori per 30' poco indicativi` : undefined,
      }))}
      footer={totalRow ? { head: totalRow.label, cells: visible.map((c) => c.render(totalRow)) } : null}
    />
  );
}

/** Log partita per partita di un giocatore. */
/** Tutte le partite, dalla più recente: prima le ultime dieci, le altre con un tocco. */
export function GameLog({ lines, names = {} }: { lines: PlayerGameLine[]; names?: Record<string, string> }) {
  const played = lines.filter((l) => l.participation === "played");
  const columns = presentColumns(played);
  return (
    <SortableTable
      columns={sortColumns(columns)}
      firstHeader="Partita"
      first={10}
      moreLabel={`Tutte le ${played.length} partite`}
      rows={played.map((l, i) =>
        lineRow(
          columns,
          l.id ?? `partita-${i}`,
          <Link href={`/partite/${l.match_id}`} className="block hover:text-primary">
            <span className="block truncate font-semibold">
              {l.own_side === "away" ? "@ " : "vs "}
              {names[l.opponent_id ?? ""] ?? l.opponent_name}
            </span>
            <span className="block text-[0.8125rem] text-muted">
              {l.match_date ? l.match_date.split("-").reverse().join("/") : "data n.d."} ·{" "}
              <span className={l.own_result === "W" ? "text-win" : l.own_result === "L" ? "text-loss" : ""}>
                {l.own_result === "W" ? "V" : l.own_result === "L" ? "S" : ""} {l.own_score}-{l.opponent_score}
              </span>
            </span>
          </Link>,
          l,
        ),
      )}
    />
  );
}
