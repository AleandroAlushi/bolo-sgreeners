import { ARC, BOARD_X, RIM_GAP, RIM_W, RIM_Y, W } from "./config";

export type Side = 0 | 1;

/**
 * Un canestro. `side` è il canestro difeso dal giocatore `side`: il giocatore 0 parte a sinistra,
 * difende il canestro di sinistra e attacca quello di destra.
 */
export interface Hoop {
  side: Side;
  /** verso il campo: +1 per il canestro di sinistra, −1 per quello di destra */
  dir: 1 | -1;
  /** faccia del tabellone verso il campo */
  boardX: number;
  /** punto del ferro attaccato al tabellone */
  back: number;
  /** punto del ferro verso il campo */
  front: number;
  center: number;
  y: number;
  width: number;
}

export function hoop(side: Side, width = RIM_W): Hoop {
  const dir = side === 0 ? 1 : -1;
  const boardX = side === 0 ? BOARD_X : W - BOARD_X;
  const back = boardX + dir * RIM_GAP;
  const front = back + dir * width;
  return { side, dir, boardX, back, front, center: (back + front) / 2, y: RIM_Y, width };
}

/** la linea da 3 si misura dal centro del ferro normale (il King restringe solo il ferro) */
export const threeLine = (side: Side) => hoop(side).center;

export const isThree = (x: number, side: Side) => Math.abs(threeLine(side) - x) > ARC;

/** dentro il ferro (tra i due bordi), con un margine per il raggio del pallone */
export function insideRim(x: number, h: Hoop, margin = 0) {
  const lo = Math.min(h.back, h.front) + margin;
  const hi = Math.max(h.back, h.front) - margin;
  return x > lo && x < hi;
}

export const other = (s: Side): Side => (s === 0 ? 1 : 0);
