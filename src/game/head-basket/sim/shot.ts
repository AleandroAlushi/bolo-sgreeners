/**
 * Il tiro: prima la traiettoria perfetta (balistica) verso il centro del ferro, poi un errore
 * casuale che cresce con distanza, stanchezza e difensore vicino. Il resto lo decide la fisica:
 * un tiro un po' corto o lungo tocca il ferro o il tabellone, e può entrare o uscire.
 */
import { CONFIG } from "../config";

const S = CONFIG.shot;

/**
 * Velocità di partenza per andare da (x, y) a (tx, ty), con il punto più alto dell'arco
 * `arc` pixel sopra il più alto dei due (ma mai sopra `arcMaxTop` dal bordo dello schermo).
 */
export function solveShot(x: number, y: number, tx: number, ty: number, arc: number, g: number = CONFIG.ball.gravity) {
  const top = Math.max(S.arcMaxTop, Math.min(y, ty) - arc);
  const up = Math.max(1, y - top);
  const vy = -Math.sqrt(2 * g * up);
  const t1 = Math.sqrt((2 * up) / g);
  const t2 = Math.sqrt((2 * Math.max(1, ty - top)) / g);
  const time = t1 + t2;
  return { vx: (tx - x) / time, vy, time };
}

export const arcFor = (dist: number) => S.arcBase + dist * S.arcPerPx;

export interface ShotFactors {
  /** distanza orizzontale dal centro del ferro */
  dist: number;
  /** energia del tiratore (0…100) */
  energy: number;
  /** quanto è vicino il difensore: 0 libero … 1 addosso (oltre 1 se salta in faccia) */
  pressure: number;
  /** tiro "a mano" in cima al salto */
  apex: boolean;
}

/** quanto manca al verde, da 0 (energia ≥ 60) a 1 (energia 0) */
export const fatigueOf = (energy: number) => Math.max(0, (CONFIG.energy.green - energy) / CONFIG.energy.green);

/** deviazione standard dell'errore, in px sul punto di arrivo */
export function shotError(f: ShotFactors) {
  let s = S.errorBase + S.errorPerPx * f.dist;
  s *= 1 + S.errorDefender * f.pressure;
  s *= 1 + S.errorFatigue * fatigueOf(f.energy) * (S.fatigueBase + f.dist / S.fatigueDist);
  if (f.apex) s *= S.apexBonus;
  return s;
}
