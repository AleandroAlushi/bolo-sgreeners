/**
 * Il tiro: la traiettoria (un arco che arriva al centro del ferro) e l'errore, che dipende da
 * distanza, bravura, difensore addosso, momento del rilascio e movimento. Il resto lo fa la fisica:
 * un tiro un po' corto o lungo tocca il ferro e può entrare o uscire.
 */
import { BALL_GRAVITY, RIM_Y } from "./config";

export interface ShotPlan {
  vx: number;
  vy: number;
  /** effetto all'indietro (rad/s, segno già nel verso del tiro) */
  spin: number;
  time: number;
}

/**
 * Velocità iniziale per passare dal punto (x, y) al punto (tx, ty) con il punto più alto
 * dell'arco `apex` unità sopra il più alto dei due.
 */
export function solveArc(x: number, y: number, tx: number, ty: number, apex: number, g = BALL_GRAVITY): ShotPlan {
  // rilascio sotto il ferro: l'arco sale `apex` sopra il ferro; sopra il ferro (in salto): un po' sopra la mano
  const top = Math.max(30, y >= ty ? ty - apex : y - apex * 0.6);
  const up = Math.max(1, y - top);
  const vy = -Math.sqrt(2 * g * up);
  const t1 = -vy / g;
  const t2 = Math.sqrt((2 * Math.max(1, ty - top)) / g);
  const time = t1 + t2;
  const vx = (tx - x) / time;
  // effetto all'indietro: per un tiro verso destra la palla gira in senso antiorario sullo schermo
  const spin = -Math.sign(vx || 1) * 9;
  return { vx, vy, spin, time };
}

/** quanto sale l'arco: tiri lunghi più alti, sotto canestro più tesi */
export function apexFor(dist: number, kind: "jump" | "layup" | "three") {
  if (kind === "layup") return 50 + dist * 0.2;
  return Math.min(320, 45 + dist * 0.36);
}

export interface ShotContext {
  /** distanza orizzontale dal centro del ferro */
  dist: number;
  /** bravura del tiratore (moltiplica l'errore: più basso è meglio) */
  skill: number;
  /** quanto è disturbato: 0 libero, 1 difensore vicino, 2 difensore che salta in faccia */
  contest: number;
  /** quanto è lontano dal punto più alto del salto (0 = perfetto, 1 = per niente) */
  timing: number;
  /** velocità orizzontale al rilascio (px/s) */
  drift: number;
  layup: boolean;
}

/** deviazione standard dell'errore sul punto di arrivo (unità di gioco) */
export function shotSigma(c: ShotContext) {
  // tarato con la fisica del ferro: libero e ben rilasciato ≈ 75% da sotto, 55% dalla media, 40% da 3
  let s = c.layup ? 16 + c.dist * 0.1 : 12 + c.dist * 0.14 + Math.max(0, c.dist - 430) * 0.04;
  s *= c.skill;
  s *= 1 + c.contest * (c.layup ? 0.75 : 0.62);
  s *= 0.72 + 0.5 * c.timing;
  s *= 1 + Math.min(0.6, c.drift / 900);
  return s;
}

/** punto da cui si misura il "centro" del ferro: un filo sopra, così la palla scende dentro */
export const AIM_Y = RIM_Y - 6;
