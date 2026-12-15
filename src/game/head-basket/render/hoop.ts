/**
 * Canestri: sostegno, tabellone di vetro, ferro e retina. La retina è fatta di nodi legati fra loro
 * (una piccola simulazione a parte, solo da vedere): si muove quando passa il pallone e "frusta"
 * sui canestri puliti.
 */
import { BALL_R, BOARD_H, BOARD_TOP, FLOOR, RIM_Y } from "../config";
import { hoop, type Side } from "../court";

const ROWS = 5;
const COLS = 6;
const SEG = 12;

interface Node {
  x: number;
  y: number;
  px: number;
  py: number;
}

export class Net {
  side: Side;
  nodes: Node[][] = [];
  private width = 0;

  constructor(side: Side) {
    this.side = side;
  }

  /** punti di attacco al ferro (cambiano se il King lo restringe) */
  private anchors(width: number) {
    const h = hoop(this.side, width);
    const out: number[] = [];
    for (let i = 0; i < COLS; i++) out.push(h.back + ((h.front - h.back) * i) / (COLS - 1));
    return out;
  }

  private build(width: number) {
    this.width = width;
    const a = this.anchors(width);
    this.nodes = [];
    for (let r = 0; r <= ROWS; r++) {
      const row: Node[] = [];
      for (let i = 0; i < COLS; i++) {
        // la retina si stringe verso il basso
        const mid = (a[0] + a[COLS - 1]) / 2;
        const x = mid + (a[i] - mid) * (1 - r * 0.09);
        const y = RIM_Y + r * SEG;
        row.push({ x, y, px: x, py: y });
      }
      this.nodes.push(row);
    }
  }

  /** colpo alla retina (canestro, ferro) */
  hit(power: number) {
    if (!this.nodes.length) return;
    for (let r = 1; r <= ROWS; r++)
      for (const n of this.nodes[r]) {
        n.py -= power * 4 * (r / ROWS);
        n.px += (Math.random() - 0.5) * power * 3;
      }
  }

  update(dt: number, width: number, ball: { x: number; y: number } | null) {
    if (!this.nodes.length || width !== this.width) this.build(width);
    const a = this.anchors(width);
    const g = 900 * dt * dt;
    for (let r = 0; r <= ROWS; r++)
      for (let i = 0; i < COLS; i++) {
        const n = this.nodes[r][i];
        if (r === 0) {
          n.x = n.px = a[i];
          n.y = n.py = RIM_Y;
          continue;
        }
        const vx = (n.x - n.px) * 0.9;
        const vy = (n.y - n.py) * 0.9;
        n.px = n.x;
        n.py = n.y;
        n.x += vx;
        n.y += vy + g;
        // il pallone spinge la retina
        if (ball) {
          const dx = n.x - ball.x;
          const dy = n.y - ball.y;
          const d = Math.hypot(dx, dy);
          if (d < BALL_R + 2 && d > 0) {
            n.x = ball.x + (dx / d) * (BALL_R + 2);
            n.y = ball.y + (dy / d) * (BALL_R + 2);
          }
        }
      }
    // vincoli: ogni nodo resta legato a quello sopra e a quelli di fianco
    for (let k = 0; k < 4; k++) {
      for (let r = 1; r <= ROWS; r++)
        for (let i = 0; i < COLS; i++) {
          const n = this.nodes[r][i];
          const up = this.nodes[r - 1][i];
          this.link(up, n, SEG, r === 1);
          if (i > 0) {
            const l = this.nodes[r][i - 1];
            const rest = Math.abs(this.nodes[0][i].x - this.nodes[0][i - 1].x) * (1 - r * 0.09);
            this.link(l, n, rest, false);
          }
        }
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
    c.strokeStyle = "rgba(245,245,245,.85)";
    c.lineWidth = 1.8;
    c.beginPath();
    // maglie a rombo: ogni nodo si collega in diagonale a quelli sotto
    for (let r = 0; r < ROWS; r++)
      for (let i = 0; i < COLS; i++) {
        const n = this.nodes[r][i];
        if (i > 0) {
          const d = this.nodes[r + 1][i - 1];
          c.moveTo(n.x, n.y);
          c.lineTo(d.x, d.y);
        }
        if (i < COLS - 1) {
          const d = this.nodes[r + 1][i + 1];
          c.moveTo(n.x, n.y);
          c.lineTo(d.x, d.y);
        }
      }
    // bordo in fondo
    const last = this.nodes[ROWS];
    c.moveTo(last[0].x, last[0].y);
    for (const n of last) c.lineTo(n.x, n.y);
    c.stroke();
  }
}

/** sostegno e tabellone (dietro ai giocatori) */
export function drawBackboard(c: CanvasRenderingContext2D, side: Side, glow: string | null) {
  const h = hoop(side);
  const bx = h.boardX;
  const o = h.dir;
  // palo e braccio, imbottiti
  c.fillStyle = "#1f2621";
  c.fillRect(bx - o * 30 - 8, BOARD_TOP + 30, 16, FLOOR - BOARD_TOP - 30);
  c.fillStyle = "#2f8a3e";
  c.fillRect(bx - o * 30 - 10, FLOOR - 120, 20, 120);
  c.strokeStyle = "#1f2621";
  c.lineWidth = 9;
  c.beginPath();
  c.moveTo(bx - o * 30, BOARD_TOP + 40);
  c.lineTo(bx - o * 6, BOARD_TOP + 52);
  c.stroke();
  // tabellone di vetro (visto di lato: una lastra, con un filo di riflesso)
  c.fillStyle = "rgba(220,240,255,.55)";
  c.fillRect(bx - 7, BOARD_TOP, 10, BOARD_H);
  c.fillStyle = "rgba(255,255,255,.85)";
  c.fillRect(bx - 2 + o * 2, BOARD_TOP + 4, 2, BOARD_H - 8);
  c.strokeStyle = glow ?? "#5ed16a";
  c.lineWidth = 3;
  c.strokeRect(bx - 7, BOARD_TOP, 10, BOARD_H);
}

/** ferro (davanti alla retina e al pallone che entra) */
export function drawRim(c: CanvasRenderingContext2D, side: Side, width: number, gold: boolean) {
  const h = hoop(side, width);
  c.lineCap = "round";
  c.strokeStyle = "#1a0d04";
  c.lineWidth = 11;
  c.beginPath();
  c.moveTo(h.boardX, RIM_Y);
  c.lineTo(h.front, RIM_Y);
  c.stroke();
  c.strokeStyle = gold ? "#ffd700" : "#ff7a1a";
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(h.boardX, RIM_Y);
  c.lineTo(h.front, RIM_Y);
  c.stroke();
  c.strokeStyle = "rgba(255,255,255,.4)";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(h.back, RIM_Y - 2);
  c.lineTo(h.front, RIM_Y - 2);
  c.stroke();
}
