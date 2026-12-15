/**
 * Numeri casuali del gioco. Normalmente Math.random; nelle prove (partite computer contro computer)
 * si fissa un seme per avere risultati ripetibili.
 */
let seeded: (() => number) | null = null;

export function setSeed(seed: number | null) {
  if (seed === null) {
    seeded = null;
    return;
  }
  let s = seed >>> 0;
  // mulberry32: piccolo e sufficiente per un gioco
  seeded = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const rand = () => (seeded ? seeded() : Math.random());
export const range = (a: number, b: number) => a + (b - a) * rand();
export const chance = (p: number) => rand() < p;

/** distribuzione normale (media 0, deviazione 1) */
export function gauss() {
  const u = Math.max(1e-9, rand());
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
