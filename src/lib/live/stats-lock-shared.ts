/** Valori del blocco delle statistiche usati sia dal server sia dal browser. */

/** Durata del blocco dopo "Termina partita". */
export const STATS_LOCK_MINUTES = 60;

/** Cookie con la password (solo server, httpOnly). */
export const UNLOCK_COOKIE = "sg-statistiche";

/** Cookie leggibile dal browser: serve solo alla diretta, per mostrare il tabellino a chi ha sbloccato. */
export const UNLOCK_HINT_COOKIE = "sg-statistiche-ok";

/** La partita è finita da meno di un'ora? (per la diretta, che gira nel browser) */
export function lockedUntil(finishedAt: string | null | undefined, now = Date.now()): number | null {
  if (!finishedAt) return null;
  const until = new Date(finishedAt).getTime() + STATS_LOCK_MINUTES * 60_000;
  return until > now ? until : null;
}

/** "22:47" nell'ora italiana. */
export const lockTime = (until: number) => new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" }).format(until);
