/**
 * BOLO, l'H-O-R-S-E degli Sgreeners. Chi comanda sceglie da dove e tira: se segna, l'altro deve rifare lo
 * stesso tiro o prende una lettera; se sbaglia, il comando passa. Chi completa la parola perde.
 * Le stesse regole, in SQL, valgono per le partite online (supabase/migrations/*_gioco_tiro.sql).
 */
import { DISTANCES, type Computer, type Distance } from "./config";

export interface Spot {
  /** indice della distanza e dell'angolo in game-config.json */
  d: number;
  a: number;
}
export interface Bolo {
  word: string;
  letters: [number, number];
  /** chi comanda e chi tira adesso */
  leader: 0 | 1;
  turn: 0 | 1;
  /** il tiro da ripetere; null = si sceglie */
  target: Spot | null;
  /** i posti già usati da chi comanda in questo giro: non si ripetono */
  used: Spot[];
  winner: 0 | 1 | null;
  last: { who: 0 | 1; spot: Spot; made: boolean; letter: boolean } | null;
}
export const SPOTS: Spot[] = DISTANCES.flatMap((d, i) => d.angoli.map((_, a) => ({ d: i, a })));
export const same = (x: Spot, y: Spot) => x.d === y.d && x.a === y.a;
export const newBolo = (word: string, first: 0 | 1 = 0): Bolo => ({ word, letters: [0, 0], leader: first, turn: first, target: null, used: [], winner: null, last: null });
export const canUse = (b: Bolo, s: Spot) => b.used.length >= SPOTS.length || !b.used.some((u) => same(u, s));

export function play(b: Bolo, spot: Spot, made: boolean): Bolo {
  if (b.winner !== null) return b;
  const who = b.turn;
  const other = (1 - who) as 0 | 1;
  if (!b.target) {
    if (!canUse(b, spot)) return b;
    // a vuoto: il comando passa. Canestro: tocca all'altro, dallo stesso posto
    if (!made) return { ...b, leader: other, turn: other, used: [], last: { who, spot, made, letter: false } };
    const used = b.used.length >= SPOTS.length ? [spot] : [...b.used, spot];
    return { ...b, turn: other, target: spot, used, last: { who, spot, made, letter: false } };
  }
  const letters: [number, number] = [...b.letters];
  if (!made) letters[who]++;
  const over = letters[who] >= b.word.length;
  return { ...b, letters, target: null, turn: b.leader, winner: over ? other : null, last: { who, spot: b.target, made, letter: !made } };
}

/** Quanto tiene premuto il computer: attorno al momento giusto, con l'errore del suo livello. */
export function computerHold(c: Computer, d: Distance, rand: () => number): number {
  // somma di tre dadi: quasi sempre vicino al centro, ogni tanto lontano
  const bell = (rand() + rand() + rand() - 1.5) / 0.5;
  return Math.max(0.12, d.tempo + bell * c.errore * (0.7 + d.metri / 16));
}
export function computerSpot(c: Computer, b: Bolo, rand: () => number): Spot {
  const free = SPOTS.filter((s) => canUse(b, s));
  const liked = free.filter((s) => c.distanze.includes(DISTANCES[s.d].id));
  const from = liked.length ? liked : free;
  return from[Math.floor(rand() * from.length)] ?? SPOTS[0];
}
