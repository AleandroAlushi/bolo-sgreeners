/**
 * Copia di sicurezza della diretta sul telefono di chi prende le statistiche.
 *
 * È separata dalla copia di lavoro (`sg-live:<id>`, quella che serve per continuare senza rete e
 * che "Salva" svuota): questa "Salva" non la tocca. Si aggiorna ogni 2 minuti di gioco, a ogni
 * cambio di periodo e prima del salvataggio; il telefono tiene le ultime 5 partite.
 * Nata dopo il 30/11/2026, quando gli ultimi 5 minuti di una partita sono andati persi.
 */
import type { LiveEvent, LiveRosterEntry } from "./engine";

export interface LiveBackup {
  v: 1;
  gameId: string;
  matchId: string;
  opponentName: string;
  savedAt: string;
  game: { period: number; periods: number; period_seconds: number; clock_remaining: number; status: string };
  roster: LiveRosterEntry[];
  events: LiveEvent[];
  /** azioni annullate durante la partita: il ripristino non le deve rimettere */
  undone?: string[];
}

const KEY = (gameId: string) => `sg-live-backup:${gameId}`;
const INDEX = "sg-live-backups";
const KEEP = 5;
/** ogni quanti secondi di gioco si rifà la copia */
export const BACKUP_EVERY = 120;
/** durata di un supplementare, come nella schermata delle statistiche */
const OVERTIME = 300;

/** Secondi di gioco trascorsi dall'inizio (supplementari compresi). */
export function playedSeconds(g: { period: number; periods: number; period_seconds: number }, remaining: number): number {
  const regular = Math.min(g.period - 1, g.periods) * g.period_seconds;
  const overtimes = Math.max(0, g.period - 1 - g.periods) * OVERTIME;
  const length = g.period > g.periods ? OVERTIME : g.period_seconds;
  return regular + overtimes + Math.max(0, length - remaining);
}

export function readBackup(gameId: string): LiveBackup | null {
  try {
    const raw = localStorage.getItem(KEY(gameId));
    return raw ? (JSON.parse(raw) as LiveBackup) : null;
  } catch {
    return null;
  }
}

/** Salva la copia; tiene solo le ultime partite. Restituisce false se il telefono non ha spazio. */
export function writeBackup(b: LiveBackup): boolean {
  try {
    localStorage.setItem(KEY(b.gameId), JSON.stringify(b));
    let index: { id: string; at: string }[] = [];
    try {
      index = JSON.parse(localStorage.getItem(INDEX) ?? "[]");
    } catch {
      index = [];
    }
    index = [{ id: b.gameId, at: b.savedAt }, ...index.filter((x) => x.id !== b.gameId)];
    for (const old of index.slice(KEEP)) localStorage.removeItem(KEY(old.id));
    localStorage.setItem(INDEX, JSON.stringify(index.slice(0, KEEP)));
    return true;
  } catch {
    return false;
  }
}

/** Scarica la copia come file sul telefono (da tenere o da mandare a chi sistema i dati). */
export function downloadBackup(b: LiveBackup) {
  const day = b.savedAt.slice(0, 10);
  const who = b.opponentName.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const url = URL.createObjectURL(new Blob([JSON.stringify(b, null, 1)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `diretta-${day}-${who || "partita"}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
