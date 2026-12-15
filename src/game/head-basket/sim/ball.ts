/**
 * Fisica del pallone scritta a mano: gravità, rimbalzi su parquet, pareti, soffitto, tabellone
 * e sui due bordi del ferro (cerchietti), con un po' di attrito. Il canestro vale solo se il
 * centro della palla attraversa il piano del ferro scendendo, tra i due bordi.
 */
import { BALL_R, CONFIG, FLOOR, W } from "../config";
import { betweenRim, type Hoop } from "./court";
import type { Side } from "./types";

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** posizione al passo prima (per disegnare in modo fluido) */
  px: number;
  py: number;
  angle: number;
  spin: number;
}

export type Contact =
  | { kind: "rim" | "board"; side: Side; speed: number }
  | { kind: "floor" | "wall"; speed: number }
  | { kind: "through"; side: Side };

const B = CONFIG.ball;

/** rimbalzo contro un punto (bordo del ferro) di raggio `r`: true se ha toccato */
function bouncePoint(b: Ball, cx: number, cy: number, r: number, k: number): number {
  const dx = b.x - cx;
  const dy = b.y - cy;
  const d = Math.hypot(dx, dy);
  const min = BALL_R + r;
  if (d >= min || d === 0) return 0;
  const nx = dx / d;
  const ny = dy / d;
  b.x = cx + nx * min;
  b.y = cy + ny * min;
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return 0;
  // componente lungo il contatto (attrito) e componente che rimbalza
  const tx = -ny;
  const ty = nx;
  const vt = b.vx * tx + b.vy * ty;
  const nvn = -vn * k;
  const nvt = vt * 0.88;
  b.vx = nx * nvn + tx * nvt;
  b.vy = ny * nvn + ty * nvt;
  b.spin += (vt / BALL_R) * 0.3;
  return -vn;
}

/** un passo del pallone libero; i contatti finiscono in `out` */
export function stepBall(b: Ball, hoops: readonly Hoop[], dt: number, out: Contact[]) {
  b.px = b.x;
  b.py = b.y;
  const n = B.substeps;
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    const oy = b.y;
    const ox = b.x;
    b.vy += B.gravity * h;
    b.x += b.vx * h;
    b.y += b.vy * h;

    // parquet
    if (b.y + BALL_R > FLOOR) {
      b.y = FLOOR - BALL_R;
      if (b.vy > 0) {
        if (b.vy > 60) out.push({ kind: "floor", speed: b.vy });
        b.vy = -b.vy * B.floorBounce;
        if (Math.abs(b.vy) < 45) b.vy = 0;
      }
      b.vx *= B.floorFriction;
      b.spin = b.vx / BALL_R;
    }
    // pareti e soffitto: niente fuori campo, la palla rimbalza
    if (b.x - BALL_R < 0 && b.vx < 0) {
      b.x = BALL_R;
      out.push({ kind: "wall", speed: -b.vx });
      b.vx = -b.vx * B.wallBounce;
    } else if (b.x + BALL_R > W && b.vx > 0) {
      b.x = W - BALL_R;
      out.push({ kind: "wall", speed: b.vx });
      b.vx = -b.vx * B.wallBounce;
    }
    if (b.y - BALL_R < 0 && b.vy < 0) {
      b.y = BALL_R;
      b.vy = -b.vy * B.wallBounce;
    }

    for (const hp of hoops) {
      // canestro: attraversa il piano del ferro dall'alto, tra i bordi
      if (oy < hp.y && b.y >= hp.y && b.vy > 0) {
        const k = (hp.y - oy) / (b.y - oy);
        const cx = ox + (b.x - ox) * k;
        if (betweenRim(cx, hp)) out.push({ kind: "through", side: hp.side });
      }
      // bordi del ferro
      for (const ex of [hp.back, hp.front]) {
        const s = bouncePoint(b, ex, hp.y, CONFIG.hoop.rimEdge, B.rimBounce);
        if (s > 0) out.push({ kind: "rim", side: hp.side, speed: s });
      }
      // tabellone: un segmento verticale (con il bordo alto arrotondato)
      const cy = Math.max(hp.boardTop, Math.min(hp.boardBottom, b.y));
      const s = bouncePoint(b, hp.boardX, cy, 3, B.boardBounce);
      if (s > 0) out.push({ kind: "board", side: hp.side, speed: s });
    }
  }
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > B.maxSpeed) {
    b.vx *= B.maxSpeed / sp;
    b.vy *= B.maxSpeed / sp;
  }
  b.angle += b.spin * dt;
}
