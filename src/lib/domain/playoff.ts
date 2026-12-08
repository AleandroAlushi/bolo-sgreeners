/**
 * Formula dei playoff e tabellone "come sarebbe oggi", dalle classifiche dei gironi.
 * Funzioni pure: nessun accesso al database.
 *
 * La formula viene dai playoff PCA Silver 2025-26 sul Livescore CSI (competizioni 831–842, 833, 834, 868):
 * il CSI non ha ancora pubblicato quella 2026-27. Se cambia, si aggiorna qui.
 */

export interface PlayoffZone {
  from: number;
  to: number;
  key: "super" | "top" | "middle" | "poule";
  label: string;
}

export interface PlayoffFormat {
  season: string;
  competition: string;
  /** da dove viene la formula (mostrato sotto il tabellone) */
  basedOn: string;
  zones: PlayoffZone[];
  /** il tabellone che ci interessa: le prime due di ogni girone */
  bracket: {
    name: string;
    /** quarti: coppie di "teste di serie" (lettera del girone + posizione), la prima gioca in casa gara 1 e 3 */
    quarters: [string, string][];
    /** semifinali: indici dei quarti che si incontrano */
    semis: [number, number][];
    rounds: { quarters: string; semis: string; final: string };
  };
}

export const PLAYOFF_FORMATS: PlayoffFormat[] = [
  {
    season: "2026-27",
    competition: "pca-silver",
    basedOn:
      "Formula dei playoff 2025-26 ricostruita dalle partite del Livescore CSI: quella 2026-27 il CSI non l'ha ancora pubblicata, quindi potrebbe cambiare.",
    zones: [
      { from: 1, to: 2, key: "super", label: "Playoff Super Silver" },
      { from: 3, to: 4, key: "top", label: "Playoff Top Silver" },
      { from: 5, to: 8, key: "middle", label: "Playoff Middle Silver" },
      { from: 9, to: 10, key: "poule", label: "Poule Silver" },
    ],
    bracket: {
      name: "Playoff Super Silver",
      quarters: [
        ["A1", "D2"],
        ["B1", "C2"],
        ["C1", "B2"],
        ["D1", "A2"],
      ],
      semis: [
        [0, 3],
        [1, 2],
      ],
      rounds: {
        quarters: "Quarti al meglio delle 3 partite (l'anno scorso a inizio aprile)",
        semis: "Semifinali al meglio delle 3 (tra fine aprile e maggio)",
        final: "Finale e finale per il 3° posto in gara secca (inizio giugno)",
      },
    },
  },
];

export function playoffFormat(season: string, competition: string): PlayoffFormat | null {
  return PLAYOFF_FORMATS.find((p) => p.season === season && p.competition === competition) ?? null;
}

export function zoneOf(format: PlayoffFormat | null, position: number): PlayoffZone | null {
  return format?.zones.find((z) => position >= z.from && position <= z.to) ?? null;
}

/** "Girone B" → "B" */
export const groupLetter = (groupName: string) => groupName.match(/Girone\s+(\S+)/i)?.[1]?.toUpperCase() ?? groupName.slice(-1).toUpperCase();

export interface SeedTeam {
  seed: string; // "A1"
  name: string;
  logo: string | null;
  isOwn: boolean;
  /** partite giocate: per dire quanto è ancora "provvisorio" */
  played: number;
}

export interface BracketGroupRow {
  position: number;
  name: string;
  logo: string | null;
  isOwn: boolean;
  played: number;
}

export interface Bracket {
  name: string;
  quarters: { home: SeedTeam | null; away: SeedTeam | null; homeSeed: string; awaySeed: string }[];
  semis: { from: [number, number] }[];
  /** il nostro percorso, se siamo dentro (oggi) */
  own: OwnPath | null;
}

export interface OwnPath {
  seed: string;
  quarter: number;
  quarterOpponent: SeedTeam | null;
  /** chi potremmo trovare in semifinale: le due squadre dell'altro quarto */
  semiOpponents: (SeedTeam | null)[];
  /** chi potremmo trovare in finale: le quattro squadre dell'altra semifinale */
  finalOpponents: (SeedTeam | null)[];
}

export function buildBracket(format: PlayoffFormat, groups: { name: string; rows: BracketGroupRow[] }[]): Bracket {
  const bySeed = new Map<string, SeedTeam>();
  for (const g of groups) {
    const letter = groupLetter(g.name);
    for (const r of g.rows) {
      const seed = `${letter}${r.position}`;
      bySeed.set(seed, { seed, name: r.name, logo: r.logo, isOwn: r.isOwn, played: r.played });
    }
  }
  const quarters = format.bracket.quarters.map(([h, a]) => ({ home: bySeed.get(h) ?? null, away: bySeed.get(a) ?? null, homeSeed: h, awaySeed: a }));
  const semis = format.bracket.semis.map((from) => ({ from }));
  const ownSeed = [...bySeed.values()].find((t) => t.isOwn)?.seed ?? null;
  return { name: format.bracket.name, quarters, semis, own: ownSeed ? pathFor(format, quarters, ownSeed) : null };
}

/** Percorso di una testa di serie (es. "A1"): avversaria nei quarti, possibili in semifinale e in finale. */
export function pathFor(format: PlayoffFormat, quarters: Bracket["quarters"], seed: string): OwnPath | null {
  const q = quarters.findIndex((x) => x.homeSeed === seed || x.awaySeed === seed);
  if (q < 0) return null;
  const quarter = quarters[q];
  const semi = format.bracket.semis.find((s) => s.includes(q))!;
  const otherQ = semi[0] === q ? semi[1] : semi[0];
  const otherSemi = format.bracket.semis.find((s) => s !== semi) ?? [];
  return {
    seed,
    quarter: q,
    quarterOpponent: quarter.homeSeed === seed ? quarter.away : quarter.home,
    semiOpponents: [quarters[otherQ].home, quarters[otherQ].away],
    finalOpponents: otherSemi.flatMap((i) => [quarters[i].home, quarters[i].away]),
  };
}

export interface GroupStandingInput {
  csi_team_id: number;
  position: number;
  played: number;
  wins: number;
  losses: number;
  ot_losses: number;
  points: number;
  points_for: number | null;
  points_against: number | null;
}

export interface GroupResultInput {
  home_csi_team_id: number | null;
  away_csi_team_id: number | null;
  home_score: number | null;
  away_score: number | null;
}

/**
 * Punti fatti/subiti e quoziente totale ricalcolati dai risultati (già corretti con i parziali): il
 * Livescore, nelle gare ai supplementari, somma due volte i tempi regolamentari. Si usano i risultati
 * solo se per quella squadra ci sono tutte le partite giocate; altrimenti restano i numeri del CSI.
 * Quoziente totale CSI = punti/partite + punti fatti/punti subiti.
 */
export function fixGroupPoints<T extends GroupStandingInput>(rows: T[], results: GroupResultInput[]) {
  const acc = new Map<number, { g: number; pf: number; pa: number }>();
  for (const r of results) {
    if (r.home_score === null || r.away_score === null) continue;
    for (const [t, f, a] of [
      [r.home_csi_team_id, r.home_score, r.away_score],
      [r.away_csi_team_id, r.away_score, r.home_score],
    ] as const) {
      if (t === null) continue;
      const cur = acc.get(t) ?? { g: 0, pf: 0, pa: 0 };
      acc.set(t, { g: cur.g + 1, pf: cur.pf + f, pa: cur.pa + a });
    }
  }
  let changed = false;
  const out = rows.map((r) => {
    const fromResults = acc.get(r.csi_team_id);
    const use = fromResults && fromResults.g === r.played;
    const pf = use ? fromResults.pf : (r.points_for ?? 0);
    const pa = use ? fromResults.pa : (r.points_against ?? 0);
    if (pf !== (r.points_for ?? 0) || pa !== (r.points_against ?? 0)) changed = true;
    return { ...r, points_for: pf, points_against: pa, point_diff: pf - pa, quotient: quotientTotal(r.points, r.played, pf, pa) };
  });
  return { rows: out, changed };
}

export const quotientTotal = (points: number, played: number, pf: number, pa: number) =>
  (played ? points / played : 0) + (pa ? pf / pa : 0);

/**
 * Il nostro percorso se finissimo in `position` nel nostro girone: si scambia il nostro posto con quello
 * di chi oggi è in quella posizione, il resto delle classifiche resta com'è.
 */
export function pathAs(format: PlayoffFormat, groups: { name: string; rows: BracketGroupRow[] }[], position: number): OwnPath | null {
  const own = groups.find((g) => g.rows.some((r) => r.isOwn));
  if (!own) return null;
  const ownRow = own.rows.find((r) => r.isOwn)!;
  const swapped = groups.map((g) =>
    g !== own
      ? g
      : {
          ...g,
          rows: g.rows.map((r) =>
            r.isOwn ? { ...r, position } : r.position === position ? { ...r, position: ownRow.position } : r,
          ),
        },
  );
  const b = buildBracket(format, swapped);
  return b.quarters.length ? pathFor(format, b.quarters, `${groupLetter(own.name)}${position}`) : null;
}
