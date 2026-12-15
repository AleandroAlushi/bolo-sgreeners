/**
 * Il campo: due canestri, uno per lato. Il canestro `side` è quello difeso dal giocatore `side`
 * (la squadra 0 parte a sinistra, difende il canestro di sinistra e attacca quello di destra).
 */
import { CONFIG, MID, RIM_Y, W } from "../config";
import type { Side } from "./types";

export interface Hoop {
  side: Side;
  /** verso il campo: +1 per il canestro di sinistra, −1 per quello di destra */
  dir: 1 | -1;
  /** faccia del tabellone */
  boardX: number;
  boardTop: number;
  boardBottom: number;
  /** centri dei due bordi del ferro */
  back: number;
  front: number;
  center: number;
  y: number;
}

export function makeHoop(side: Side, opening: number = CONFIG.hoop.rimOpening): Hoop {
  const h = CONFIG.hoop;
  const dir = side === 0 ? 1 : -1;
  const boardX = side === 0 ? h.boardX : W - h.boardX;
  const back = boardX + dir * h.rimGap;
  const front = back + dir * (opening + 2 * h.rimEdge);
  return { side, dir, boardX, boardTop: RIM_Y - h.boardAbove, boardBottom: RIM_Y + h.boardBelow, back, front, center: (back + front) / 2, y: RIM_Y };
}

export const other = (s: Side): Side => (s === 0 ? 1 : 0);

/** il tiro vale 3 se i piedi allo stacco sono nella propria metà campo */
export function pointsFrom(takeoffX: number, team: Side): 2 | 3 {
  const ownHalf = team === 0 ? takeoffX < MID : takeoffX > MID;
  return ownHalf ? 3 : 2;
}

/** il centro della palla è tra i due bordi del ferro */
export function betweenRim(x: number, h: Hoop) {
  const lo = Math.min(h.back, h.front) + CONFIG.hoop.rimEdge;
  const hi = Math.max(h.back, h.front) - CONFIG.hoop.rimEdge;
  return x > lo && x < hi;
}
