/** Il campo con i giocatori: i migliori cinque per statistica, o la rosa divisa per ruolo. Funzioni pure. */
import { roleRank } from "./roster";
import { buildLeaderboard, type StatDefinition, type TotalsRow } from "./stats";

export interface CourtPlayer {
  slug: string;
  /** soprannome o cognome, sotto la figura */
  name: string;
  role: string | null;
  /** numero grande: la statistica, o il numero di maglia nella rosa */
  value: string;
  /** valore per sapere chi è il migliore (null nella rosa) */
  score: number | null;
  /** "punti", "rimbalzi"…: quando ognuno è il migliore in una statistica diversa (chi ne guida due le ha entrambe) */
  leads?: { value: string; unit: string }[];
  /** riga di dettaglio quando si tocca il giocatore */
  detail: string;
  /** copertina del video o caricatura, se manca il mezzo busto */
  photo: string | null;
}

export interface CourtLineup {
  id: string;
  /** "Punti", "Playmaker"… */
  label: string;
  /** spiega il numero: "I migliori per punti in questa partita." */
  caption: string;
  players: CourtPlayer[];
}

/**
 * Mette i cinque ai loro posti, dal playmaker al centro, secondo il ruolo. Con due giocatori dello
 * stesso ruolo il secondo scala al posto vicino: il campo resta sempre coperto.
 */
export function onCourtOrder<T extends { role: string | null; score: number | null }>(players: T[]): T[] {
  return [...players].sort((a, b) => roleRank(a.role) - roleRank(b.role) || (b.score ?? 0) - (a.score ?? 0));
}

const UNITS: Record<string, string> = { Punti: "punti", Rimbalzi: "rimbalzi", Assist: "assist", Recuperi: "recuperi", Stoppate: "stoppate" };

/**
 * Il primo di ogni statistica, tutti insieme in campo. Chi ne guida più di una compare una volta
 * sola, con tutte le sue. I giocatori di ogni gruppo sono già in ordine, dal migliore.
 */
export function leadersLineup(lineups: CourtLineup[]): CourtLineup | null {
  const found = new Map<string, CourtPlayer>();
  for (const l of lineups) {
    const top = l.players[0];
    if (!top) continue;
    const lead = { value: top.value, unit: UNITS[l.label] ?? l.label.toLowerCase() };
    const before = found.get(top.slug);
    if (before) found.set(top.slug, { ...before, leads: [...before.leads!, lead], detail: `${before.detail.replace(/ a partita.*$/, "")}, ${lead.value} ${lead.unit} a partita` });
    else found.set(top.slug, { ...top, score: null, leads: [lead] });
  }
  const players = [...found.values()];
  return players.length > 1 ? { id: "migliori", label: "I migliori", caption: "Il primo in ognuna delle statistiche principali.", players } : null;
}

/** Chi va in campo, per una riga di statistiche (null: giocatore senza scheda). */
export type CourtPerson = Pick<CourtPlayer, "slug" | "name" | "role" | "photo"> & { games?: number | null };

/** I primi cinque per ognuna delle cinque medie principali, con le stesse soglie delle classifiche. */
export function averageLineups(defs: StatDefinition[], rows: TotalsRow[], person: (playerId: string) => CourtPerson | null): CourtLineup[] {
  return (
    [
      ["ppg", "Punti"],
      ["rpg", "Rimbalzi"],
      ["apg", "Assist"],
      ["spg", "Recuperi"],
      ["bpg", "Stoppate"],
    ] as const
  ).flatMap(([key, label]): CourtLineup[] => {
    const def = defs.find((d) => d.key === key);
    const what = UNITS[label];
    const five = (def ? buildLeaderboard(def, rows, 5).slice(0, 5) : []).flatMap((e): CourtPlayer[] => {
      const p = person(e.playerId);
      if (!p || e.value <= 0) return [];
      return [{ slug: p.slug, name: p.name, role: p.role, photo: p.photo, value: e.display, score: e.value, detail: `${e.display} ${what} a partita${p.games ? `, ${p.games} partite` : ""}` }];
    });
    return five.length > 1 ? [{ id: key, label, caption: `I cinque migliori per ${what} a partita.`, players: five }] : [];
  });
}
