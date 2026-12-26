/** La retina: spago annodato a rombi, appeso al ferro. Il pallone la gonfia e quando esce lei torna su. */
import type { V3 } from "@/components/scene/gl";
import { BALL_R, NET_H, RIM_R, RIM_Y } from "./sim";

const COLS = 12;
const ROWS = 7;
const STEP = 1 / 120;
const WIDE = 0.0065;
/** quella sfilacciata del cortile: mancano questi pezzi */
const TORN = [37, 52, 53, 71, 78, 90, 91, 103, 104, 109, 118, 119, 127, 128, 130, 137, 141];

export class Net {
  private readonly p: Float32Array;
  private readonly q: Float32Array;
  private readonly links: [number, number, number][] = [];
  private spare = 0;
  /** 0 sfilacciata, 1 nuova, 2 di cotone spesso, 3 con i colori */
  private look = 1;
  /** quanto si muove ancora */
  private energy = 0;
  /** posizione (3) e lato del nastro (1), quattro vertici per ogni pezzo di spago */
  readonly mesh: Float32Array;
  readonly index: Uint16Array;

  constructor() {
    this.p = new Float32Array(COLS * ROWS * 3);
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const v = r / (ROWS - 1);
        const a = ((c + (r % 2) * 0.5) / COLS) * Math.PI * 2;
        const wide = RIM_R + (0.118 - RIM_R) * Math.pow(v, 0.7);
        this.p.set([Math.cos(a) * wide, RIM_Y - 0.008 - v * NET_H, Math.sin(a) * wide], (r * COLS + c) * 3);
      }
    this.q = this.p.slice();
    for (let r = 0; r < ROWS - 1; r++)
      for (let c = 0; c < COLS; c++) {
        const a = r * COLS + c;
        for (const k of [c, (c + (r % 2 ? 1 : COLS - 1)) % COLS]) {
          const b = (r + 1) * COLS + k;
          this.links.push([a, b, this.far(a, b)]);
        }
      }
    // il giro in fondo non si allarga più del pallone
    this.mesh = new Float32Array(this.links.length * 16);
    this.index = new Uint16Array(this.links.length * 6);
    this.links.forEach((_, i) => this.index.set([0, 1, 2, 2, 1, 3].map((k) => k + i * 4), i * 6));
  }
  private far(a: number, b: number) {
    const { p } = this;
    return Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]);
  }

  style(level: number) {
    this.look = level;
    this.energy = 1;
  }

  /** colpo secco: il ferro che trema, o la retina che schizza su quando il pallone esce */
  kick(up: number, side = 0) {
    this.energy = 1;
    for (let r = 1; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const i = (r * COLS + c) * 3;
        const v = (r / (ROWS - 1)) ** 2;
        this.q[i] -= side * v * STEP;
        this.q[i + 1] -= up * v * STEP;
      }
  }

  step(dt: number, balls: V3[]) {
    const near = balls.some((b) => Math.hypot(b[0], b[2]) < 0.45 && Math.abs(b[1] - (RIM_Y - NET_H / 2)) < 0.5);
    if (near) this.energy = 1;
    if (this.energy < 0.002) return;
    this.spare = Math.min(0.05, this.spare + dt);
    while (this.spare >= STEP) {
      this.spare -= STEP;
      this.tick(near ? balls : []);
    }
  }
  private tick(balls: V3[]) {
    const { p, q } = this;
    let moved = 0;
    for (let i = COLS * 3; i < p.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = (p[i + k] - q[i + k]) * 0.982;
        q[i + k] = p[i + k];
        p[i + k] += v + (k === 1 ? -9.8 * STEP * STEP : 0);
        moved += Math.abs(v);
      }
    }
    this.energy = this.energy * 0.985 + moved * 0.002;
    for (let n = 0; n < 5; n++) {
      for (const [a, b, len] of this.links) {
        const d = [p[b * 3] - p[a * 3], p[b * 3 + 1] - p[a * 3 + 1], p[b * 3 + 2] - p[a * 3 + 2]];
        const l = Math.hypot(d[0], d[1], d[2]) || 1e-6;
        // lo spago tira ma non spinge: quando si accorcia si affloscia piano
        const pull = ((l - len) / l) * (l > len ? 0.5 : 0.12);
        const fixed = a < COLS;
        for (let k = 0; k < 3; k++) {
          if (!fixed) p[a * 3 + k] += d[k] * pull;
          p[b * 3 + k] -= d[k] * pull * (fixed ? 2 : 1);
        }
      }
      for (const b of balls)
        for (let i = COLS * 3; i < p.length; i += 3) {
          const d = [p[i] - b[0], p[i + 1] - b[1], p[i + 2] - b[2]];
          const l = Math.hypot(d[0], d[1], d[2]);
          const r = BALL_R + 0.006;
          if (l < r && l > 1e-6) for (let k = 0; k < 3; k++) p[i + k] = b[k] + (d[k] / l) * r;
        }
    }
  }

  /** nastri sottili girati verso chi guarda */
  ribbons(eye: V3): Float32Array {
    const { p, mesh } = this;
    const wide = this.look >= 2 ? WIDE * 1.45 : this.look === 0 ? WIDE * 0.85 : WIDE;
    this.links.forEach(([a, b], i) => {
      if (this.look === 0 && TORN.includes(i)) {
        mesh.fill(0, i * 16, i * 16 + 16);
        return;
      }
      const A = [p[a * 3], p[a * 3 + 1], p[a * 3 + 2]];
      const B = [p[b * 3], p[b * 3 + 1], p[b * 3 + 2]];
      const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
      const e = [eye[0] - A[0], eye[1] - A[1], eye[2] - A[2]];
      const s = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
      const l = Math.hypot(s[0], s[1], s[2]) || 1;
      for (let k = 0; k < 4; k++) {
        const o = k < 2 ? A : B;
        const w = ((k % 2 ? 1 : -1) * wide) / l;
        mesh.set([o[0] + s[0] * w, o[1] + s[1] * w, o[2] + s[2] * w, k % 2 ? 1 : -1], i * 16 + k * 4);
      }
    });
    return mesh;
  }
}
