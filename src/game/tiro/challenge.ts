/**
 * La sfida a distanza: dieci tiri decisi da un numero (il seme), uguali per tutti e senza miglioramenti.
 * Il punteggio lo rifà il database con le stesse regole (supabase/migrations/*_gioco_tiro.sql).
 */
import { CONFIG, DISTANCES } from "./config";
import type { Spot } from "./bolo";
import { judge } from "./sim";

/** generatore semplice, facile da rifare uguale in SQL: 31 bit, solo numeri interi */
const next = (x: number) => (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
/** quante volte esce ogni distanza, su dieci */
const DECK = [0, 0, 1, 1, 1, 1, 2, 2, 2, 3];

export function sequence(seed: number): Spot[] {
  const deck = [...DECK];
  let x = seed & 0x7fffffff;
  const pick = (n: number) => {
    x = next(x);
    return (x >> 16) % n;
  };
  for (let i = deck.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck.slice(0, CONFIG.sfida.tiri).map((d) => ({ d, a: pick(DISTANCES[d].angoli.length) }));
}
/** punti di un tiro, dai millisecondi tenuti premuti: il perfetto vale doppio */
export function points(d: number, held: number): number {
  const dist = DISTANCES[d];
  const g = judge(held / 1000, dist)?.grade;
  return g === "perfetto" ? dist.valore * 2 : g === "buono" ? dist.valore : 0;
}
export const total = (seed: number, holds: number[]) => sequence(seed).reduce((a, s, i) => a + (holds[i] === undefined ? 0 : points(s.d, holds[i])), 0);
export const maxTotal = (seed: number) => sequence(seed).reduce((a, s) => a + DISTANCES[s.d].valore * 2, 0);
