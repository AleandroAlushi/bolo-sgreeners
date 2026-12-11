/** Valori del blocco delle statistiche usati sia dal server sia dal browser. */

/** Rete di sicurezza: se nessuno le sblocca per tutti, il blocco finisce comunque dopo 24 ore. */
export const STATS_LOCK_MAX_HOURS = 24;

/** Cookie con la password (solo server, httpOnly). */
export const UNLOCK_COOKIE = "sg-statistiche";

/** Cookie leggibile dal browser: serve solo alla diretta, per mostrare il tabellino a chi ha sbloccato. */
export const UNLOCK_HINT_COOKIE = "sg-statistiche-ok";

/**
 * Statistiche ancora bloccate? Sì da "Termina partita" finché qualcuno non le sblocca per tutti
 * (stats_released_at), al massimo per 24 ore. Restituisce la scadenza di sicurezza, o null se libere.
 */
export function lockedUntil(finishedAt: string | null | undefined, releasedAt?: string | null, now = Date.now()): number | null {
  if (!finishedAt || releasedAt) return null;
  const until = new Date(finishedAt).getTime() + STATS_LOCK_MAX_HOURS * 3_600_000;
  return until > now ? until : null;
}
