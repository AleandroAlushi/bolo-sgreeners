/**
 * Retina del canestro: nodi legati tra loro (una piccola simulazione solo da vedere). Pende
 * dall'anello in prospettiva, si muove quando ci passa il pallone e "frusta" sui canestri puliti.
 */
import { BALL_R, RIM_Y } from "../config";
import type { Hoop } from "../sim/court";
import { RIM_RX } from "./arena";

const COLS = 12;
const ROWS = 5;
const SEG = 11;

interface Node {
  x: number;
  y: number;
  px: number;
  py: number;
}

export class Net {
  private nodes: Node[][] = [];

  constructor(private h: Hoop) {}

  /** il canestro può cambiare (ferro stretto del King) */
  setHoop(h: Hoop) {
    this.h = h;
  }

  private anchor(i: number, r = 0) {
    const a = (i / COLS) * Math.PI * 2;
    const shrink = 1 - r * 0.1;
    return { x: this.h.center + Math.cos(a) * RIM_RX(this.h) * shrink, y: RIM_Y + Math.sin(a) * 10 * shrink + r * SEG };
  }

  private build() {
    this.nodes = [];
    for (let r = 0; r <= ROWS; r++) {
      const row: Node[] = [];
      for (let i = 0; i < COLS; i++) {
        const p = this.anchor(i, r);
        row.push({ x: p.x, y: p.y, px: p.x, py: p.y });
      }
      this.nodes.push(row);
    }
  }

  hit(power: number) {
    for (let r = 1; r <= ROWS; r++)
      for (const n of this.nodes[r] ?? []) {
        n.py -= power * 5 * (r / ROWS);
        n.px += (Math.random() - 0.5) * power * 3;
      }
  }

  update(dt: number, ball: { x: number; y: number } | null) {
    if (!this.nodes.length) this.build();
    const g = 900 * dt * dt;
    for (let r = 0; r <= ROWS; r++)
      for (let i = 0; i < COLS; i++) {
        const n = this.nodes[r][i];
        if (r === 0) {
          const a = this.anchor(i);
          n.x = n.px = a.x;
          n.y = n.py = a.y;
          continue;
        }
        const vx = (n.x - n.px) * 0.9;
        const vy = (n.y - n.py) * 0.9;
        n.px = n.x;
        n.py = n.y;
        n.x += vx;
        n.y += vy + g;
        if (ball) {
          const dx = n.x - ball.x;
          const dy = n.y - ball.y;
          const d = Math.hypot(dx, dy);
          if (d < BALL_R && d > 0) {
            n.x = ball.x + (dx / d) * BALL_R;
            n.y = ball.y + (dy / d) * BALL_R;
          }
        }
      }
    for (let k = 0; k < 4; k++)
      for (let r = 1; r <= ROWS; r++)
        for (let i = 0; i < COLS; i++) {
          this.link(this.nodes[r - 1][i], this.nodes[r][i], SEG, r === 1);
          const j = (i + 1) % COLS;
          const a0 = this.anchor(i, r);
          const a1 = this.anchor(j, r);
          this.link(this.nodes[r][i], this.nodes[r][j], Math.hypot(a1.x - a0.x, a1.y - a0.y), false);
        }
  }

  private link(a: Node, b: Node, rest: number, pinA: boolean) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1e-6;
    const diff = (d - rest) / d;
    if (pinA) {
      b.x -= dx * diff;
      b.y -= dy * diff;
    } else {
      a.x += dx * diff * 0.5;
      a.y += dy * diff * 0.5;
      b.x -= dx * diff * 0.5;
      b.y -= dy * diff * 0.5;
    }
  }

  draw(c: CanvasRenderingContext2D) {
    if (!this.nodes.length) return;
    c.strokeStyle = "rgba(250,250,250,.88)";
    c.lineWidth = 1.6;
    c.beginPath();
    for (let r = 0; r < ROWS; r++)
      for (let i = 0; i < COLS; i++) {
        const n = this.nodes[r][i];
        const d1 = this.nodes[r + 1][(i + 1) % COLS];
        const d2 = this.nodes[r + 1][(i + COLS - 1) % COLS];
        c.moveTo(n.x, n.y);
        c.lineTo(d1.x, d1.y);
        c.moveTo(n.x, n.y);
        c.lineTo(d2.x, d2.y);
      }
    c.stroke();
  }
}
