/** Il campo con i giocatori: i migliori cinque per statistica, o la rosa divisa per ruolo. Funzioni pure. */
import { roleRank } from "./roster";

export interface CourtPlayer {
  slug: string;
  /** soprannome o cognome, sotto la figura */
  name: string;
  role: string | null;
  /** numero grande: la statistica, o il numero di maglia nella rosa */
  value: string;
  /** valore per sapere chi è il migliore (null nella rosa) */
  score: number | null;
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
