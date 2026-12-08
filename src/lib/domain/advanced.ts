/**
 * Statistiche avanzate dei giocatori: efficiency (EFF), Game Score (GmSc) e PER "Sgreeners".
 * Funzioni pure: nessun accesso al database.
 */

type Num = number | null | undefined;
const val = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Riga di statistiche di una partita (box score). */
export interface LineStats {
  points?: Num;
  fgm?: Num;
  fga?: Num;
  ftm?: Num;
  fta?: Num;
  oreb?: Num;
  dreb?: Num;
  reb?: Num;
  ast?: Num;
  stl?: Num;
  blk?: Num;
  tov?: Num;
  pf?: Num;
}

const all = (l: LineStats, keys: (keyof LineStats)[]) => {
  const v = keys.map((k) => val(l[k]));
  return v.some((x) => x === null) ? null : (v as number[]);
};

/** Efficiency (come l'NBA): punti + rimbalzi + assist + recuperi + stoppate − tiri e liberi sbagliati − perse. */
export function lineEff(l: LineStats): number | null {
  const v = all(l, ["points", "reb", "ast", "stl", "blk", "fga", "fgm", "fta", "ftm", "tov"]);
  if (!v) return null;
  const [pts, reb, ast, stl, blk, fga, fgm, fta, ftm, tov] = v;
  return pts + reb + ast + stl + blk - (fga - fgm) - (fta - ftm) - tov;
}

/**
 * Game Score di John Hollinger: il "voto" di una partita.
 * PTS + 0,4·FG − 0,7·FGA − 0,4·(FTA − FT) + 0,7·ORB + 0,3·DRB + STL + 0,7·AST + 0,7·BLK − 0,4·PF − TOV
 */
export function gameScore(l: LineStats): number | null {
  const v = all(l, ["points", "fgm", "fga", "fta", "ftm", "oreb", "dreb", "stl", "ast", "blk", "pf", "tov"]);
  if (!v) return null;
  const [pts, fgm, fga, fta, ftm, oreb, dreb, stl, ast, blk, pf, tov] = v;
  return pts + 0.4 * fgm - 0.7 * fga - 0.4 * (fta - ftm) + 0.7 * oreb + 0.3 * dreb + stl + 0.7 * ast + 0.7 * blk - 0.4 * pf - tov;
}

/** Totali di stagione di un giocatore, dalle view: per ogni voce il valore nelle partite con i minuti (<col>_on_min). */
export type SeasonRow = { player_id: string | null; minutes?: unknown } & Record<string, unknown>;

/** Sotto questi minuti (nelle partite con i minuti) il PER dice poco: non si mostra. */
export const PER_MIN_MINUTES = 60;

const STATS = ["points", "fgm", "fga", "fg3m", "ftm", "fta", "oreb", "dreb", "reb", "ast", "stl", "blk", "tov", "pf"] as const;

/**
 * PER (Player Efficiency Rating, John Hollinger) con la nostra squadra al posto della lega: i pesi
 * (valore di un possesso, quota di rimbalzi difensivi, quanto i canestri nascono da assist) vengono dai
 * totali della squadra nella stagione, il ritmo non serve (stesse partite per tutti) e la scala è tale
 * che la media degli Sgreeners, pesata sui minuti, valga 15. Contano solo le partite con i minuti.
 * Restituisce player_id → PER (null sotto i 60 minuti o senza dati).
 */
export function seasonPer(rows: SeasonRow[]): Map<string, number | null> {
  const players = rows
    .filter((r) => r.player_id && (val(r.minutes) ?? 0) > 0)
    .map((r) => {
      const s = Object.fromEntries(STATS.map((c) => [c, val(r[`${c}_on_min`]) ?? 0])) as Record<(typeof STATS)[number], number>;
      return { id: r.player_id!, minutes: val(r.minutes)!, s };
    });
  const out = new Map<string, number | null>();
  const T = Object.fromEntries(STATS.map((c) => [c, players.reduce((a, p) => a + p.s[c], 0)])) as Record<(typeof STATS)[number], number>;
  const minutes = players.reduce((a, p) => a + p.minutes, 0);
  if (!minutes || !T.fgm || !T.ftm || !T.pf || !T.reb) {
    for (const p of players) out.set(p.id, null);
    return out;
  }
  const astFg = T.ast / T.fgm;
  const factor = 2 / 3 - (0.5 * astFg) / (2 * (T.fgm / T.ftm));
  const vop = T.points / (T.fga - T.oreb + T.tov + 0.44 * T.fta);
  const drbp = T.dreb / T.reb;
  const uper = (s: Record<(typeof STATS)[number], number>, min: number) =>
    (1 / min) *
    (s.fg3m +
      (2 / 3) * s.ast +
      (2 - factor * astFg) * s.fgm +
      s.ftm * 0.5 * (1 + (1 - astFg) + (2 / 3) * astFg) -
      vop * s.tov -
      vop * drbp * (s.fga - s.fgm) -
      vop * 0.44 * (0.44 + 0.56 * drbp) * (s.fta - s.ftm) +
      vop * (1 - drbp) * (s.reb - s.oreb) +
      vop * drbp * s.oreb +
      vop * s.stl +
      vop * drbp * s.blk -
      s.pf * (T.ftm / T.pf - 0.44 * (T.fta / T.pf) * vop));
  const teamAvg = players.reduce((a, p) => a + uper(p.s, p.minutes) * p.minutes, 0) / minutes;
  for (const p of players) out.set(p.id, p.minutes >= PER_MIN_MINUTES && teamAvg > 0 ? (uper(p.s, p.minutes) * 15) / teamAvg : null);
  return out;
}

/** PER di carriera: media delle stagioni pesata sui minuti giocati. */
export function careerPer(seasons: { per: number | null; minutes: number | null }[]): number | null {
  const ok = seasons.filter((s): s is { per: number; minutes: number } => s.per !== null && (s.minutes ?? 0) > 0);
  const min = ok.reduce((a, s) => a + s.minutes, 0);
  return min ? ok.reduce((a, s) => a + s.per * s.minutes, 0) / min : null;
}

/** Spiegazioni delle sigle avanzate, mostrate solo quando si tocca la ⓘ. */
export const STAT_INFO: Record<string, { title: string; text: string }> = {
  EFF: {
    title: "Efficiency",
    text: "EFF = (punti + rimbalzi + assist + recuperi + stoppate) − (tiri dal campo sbagliati + tiri liberi sbagliati + palle perse). Più è alta, più hai inciso sulla partita.",
  },
  "EFF/G": {
    title: "Efficiency a partita",
    text: "Media dell'efficiency nelle partite giocate. EFF = (punti + rimbalzi + assist + recuperi + stoppate) − (tiri dal campo sbagliati + tiri liberi sbagliati + palle perse). Più è alta, più hai inciso sulla partita.",
  },
  "EFF/30": {
    title: "Efficiency per 30 minuti",
    text: "EFF/30 = efficiency totale ÷ minuti giocati × 30. È l'efficiency riportata a 30 minuti in campo, per confrontare minutaggi diversi.",
  },
  PER: {
    title: "PER · Player Efficiency Rating",
    text: "Indice di John Hollinger. Somma tutte le azioni del giocatore, ciascuna pesata per quanto vale in media per la squadra in quella stagione (valore di un possesso, quota di rimbalzi offensivi e difensivi, canestri nati da assist), e la divide per i minuti giocati. Il risultato è riscalato in modo che la media della squadra, pesata sui minuti, sia 15.",
  },
  GmSc: {
    title: "Game Score",
    text: "Indice di John Hollinger per una singola partita. GmSc = punti + 0,4 × tiri segnati − 0,7 × tiri tentati − 0,4 × liberi sbagliati + 0,7 × rimbalzi offensivi + 0,3 × rimbalzi difensivi + recuperi + 0,7 × assist + 0,7 × stoppate − 0,4 × falli − palle perse. Più è alto, più hai inciso sulla partita.",
  },
};

/** Spiegazione per una voce del catalogo (classifiche dei Leader). */
export const STAT_INFO_BY_KEY: Record<string, string> = { eff: "EFF", effpg: "EFF/G", eff_p30: "EFF/30", per: "PER" };
