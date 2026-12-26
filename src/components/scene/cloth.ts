/**
 * Un telo vero: una griglia di punti legati fra loro (Verlet), appesa ad alcuni punti fissi.
 * Le pieghe non sono disegnate, vengono dal peso e da come è appeso. Lo usano il banner della
 * partita (banner.tsx) e le maglie dello spogliatoio (cloth-line.ts). Unità: 1 = 100 pixel.
 */
export interface ClothOptions {
  width: number;
  height: number;
  /** punti in orizzontale e in verticale */
  nx: number;
  ny: number;
  /** dove è appeso, in coordinate del telo (0…1, v dall'alto) */
  pins: [number, number][];
  /** quanto i punti fissi sono più vicini della stoffa: più è alto, più il telo fa la pancia */
  slack: number;
  /** resistenza alla piega, 0…1: cotone leggero 0.1, telo pesante 0.5 */
  stiff: number;
  /** celle dove c'è stoffa (la maglietta non riempie il rettangolo) */
  inside?: (u: number, v: number) => boolean;
  /** quante righe in alto sono la tasca infilata nell'asta: si muovono con lei; la stoffa in più fa onde verticali */
  rail?: number;
  /** quanto tiene la forma, 0…1: una maglietta è doppia e cucita, un telo no */
  hold?: number;
  /** onde morbide già nella stoffa, più larghe verso il basso */
  wave?: number;
  /** le pieghe che la stoffa prende da sola (z in ogni punto): ci torna piano dopo ogni movimento */
  relief?: (u: number, v: number) => number;
  /** peso; 1 = un telo libero */
  weight?: number;
  /** asta nell'orlo in basso */
  bar?: boolean;
}

export class Cloth {
  readonly pos: Float32Array;
  readonly normal: Float32Array;
  /** quanto un punto sta in fondo a una piega: 0 fuori, 1 dentro */
  readonly crease: Float32Array;
  readonly uv: Float32Array;
  readonly index: Uint16Array;
  private readonly prev: Float32Array;
  private readonly free: Uint8Array;
  private readonly links: { a: Uint16Array; b: Uint16Array; rest: Float32Array; k: Float32Array };
  /** fin dove la stoffa può andare indietro */
  wall = -0.1;
  /** urti con altre cose (il pallone, il pavimento), dopo ogni passo */
  collide: ((pos: Float32Array, prev: Float32Array, free: Uint8Array) => void) | null = null;
  private readonly start: Float32Array;
  private readonly rest: Float32Array | null;
  private wind = 0;
  private clock = 0;

  constructor(readonly o: ClothOptions) {
    const { nx, ny, width, height } = o;
    const n = nx * ny;
    this.pos = new Float32Array(n * 3);
    this.normal = new Float32Array(n * 3);
    this.crease = new Float32Array(n);
    this.uv = new Float32Array(n * 2);
    this.free = new Uint8Array(n).fill(1);
    const inside = (i: number, j: number) => !o.inside || o.inside(i / (nx - 1), j / (ny - 1));
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        const [u, v] = [i / (nx - 1), j / (ny - 1)];
        this.uv.set([u, v], k * 2);
        if (!inside(i, j)) this.free[k] = 0;
        // una stoffa non è mai perfettamente piana: da qui nascono le pieghe
        const z = 0.012 * Math.sin(u * 17 + v * 5) + 0.01 * Math.sin(u * 7.3 - v * 9 + 1.7) + 0.008 * Math.sin(u * 29 + 4) + (o.wave ?? 0) * (Math.sin(u * 23 + v * 2.4 + 0.8) * (0.15 + 0.85 * v) + 0.45 * Math.sin(u * 13 - v * 4.2) * (1 - v * 0.5));
        this.pos.set([(u - 0.5) * width * (1 - o.slack), (0.5 - v) * height, z], k * 3);
      }
    const relief = o.relief;
    this.rest = relief ? Float32Array.from({ length: n }, (_, k) => relief(this.uv[k * 2], this.uv[k * 2 + 1])) : null;
    for (const [u, v] of o.pins) {
      const k = Math.round(v * (ny - 1)) * nx + Math.round(u * (nx - 1));
      this.free[k] = 0;
      this.pos[k * 3 + 2] = 0;
    }
    if (o.rail)
      for (let k = 0; k < nx * o.rail; k++) {
        const i = k % nx;
        this.free[k] = 0;
        this.pos[k * 3 + 2] = 0.052 + 0.03 * Math.sin(i * 0.52 + 0.6) * Math.sin(i * 0.19 + 1);
      }
    this.prev = this.pos.slice();
    this.start = this.pos.slice(0, nx * 3 * (o.rail || 0));

    const a: number[] = [];
    const b: number[] = [];
    const rest: number[] = [];
    const stiff: number[] = [];
    const [dx, dy] = [width / (nx - 1), height / (ny - 1)];
    const link = (i: number, j: number, di: number, dj: number, k: number) => {
      const [i2, j2] = [i + di, j + dj];
      if (i2 < 0 || i2 >= nx || j2 >= ny || !inside(i, j) || !inside(i2, j2)) return;
      a.push(j * nx + i);
      b.push(j2 * nx + i2);
      rest.push(Math.hypot(di * dx, dj * dy));
      stiff.push(k);
    };
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        link(i, j, 1, 0, 1);
        link(i, j, 0, 1, 1);
        link(i, j, 1, 1, 0.5);
        link(i, j, -1, 1, 0.5);
        link(i, j, 2, 0, o.stiff);
        link(i, j, 0, 2, o.stiff);
        link(i, j, 4, 0, o.stiff * 0.7);
        if (o.bar && j === ny - 1) for (const s of [6, 12]) link(i, j, s, 0, 0.8);
      }
    this.links = { a: Uint16Array.from(a), b: Uint16Array.from(b), rest: Float32Array.from(rest), k: Float32Array.from(stiff) };

    const tri: number[] = [];
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const k = j * nx + i;
        if (inside(i, j) && inside(i + 1, j) && inside(i, j + 1) && inside(i + 1, j + 1)) tri.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
      }
    this.index = Uint16Array.from(tri);
  }

  /** sposta l'orlo in alto insieme all'asta: di quanto, e di quanto ruota attorno al suo centro (0, cy) */
  rail(x: number, y: number, z: number, a: number, cy: number) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (let p = 0; p < this.start.length; p += 3) {
      const [dx, dy] = [this.start[p], this.start[p + 1] - cy];
      this.pos[p] = x + dx * c - dy * s;
      this.pos[p + 1] = y + cy + dx * s + dy * c;
      this.pos[p + 2] = z + this.start[p + 2];
      this.prev.set(this.pos.subarray(p, p + 3), p);
    }
  }

  /** un colpo d'aria: passa da un lato all'altro e si spegne */
  gust(force: number) {
    this.wind = Math.max(-1.6, Math.min(1.6, this.wind + force));
  }

  /** un filo d'aria che non si somma a quello che c'è già: per i colpi a raffica */
  breathe(force: number) {
    this.wind = Math.max(this.wind, force);
  }

  /** qualcuno tocca il telo nel punto (u, v) */
  poke(u: number, v: number, force: number) {
    const { nx, ny } = this.o;
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const d = Math.hypot((i / (nx - 1) - u) * 1.8, j / (ny - 1) - v);
        if (d < 0.34) this.prev[(j * nx + i) * 3 + 2] += force * (1 - d / 0.34) ** 2;
      }
  }

  /** ciò a cui è appeso accelera di lato: la stoffa resta indietro, più verso l'orlo che in alto */
  sway(ax: number, az = 0) {
    const { nx, ny } = this.o;
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        if (!this.free[k]) continue;
        this.pos[k * 3] -= ax * (0.25 + (0.75 * j) / ny);
        this.pos[k * 3 + 2] += (az * j) / ny;
      }
  }

  /** un passo di 1/60 di secondo; restituisce quanto si sta ancora muovendo */
  step(rounds = 5) {
    const { pos, prev, free } = this;
    const { nx, ny } = this.o;
    const h = 1 / 60;
    this.clock += h;
    this.wind *= 0.975;
    let energy = 0;
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        if (!free[k]) continue;
        const heavy = this.o.bar && j === ny - 1 ? 2.2 : 1;
        const breeze = this.wind * 5.5 * Math.sin(i * 0.16 - this.clock * 5.2 + j * 0.05) * (j / ny);
        for (let c = 0; c < 3; c++) {
          const p = k * 3 + c;
          const v = (pos[p] - prev[p]) * 0.972;
          energy += v * v;
          prev[p] = pos[p];
          pos[p] += v + (c === 1 ? -9.8 * heavy * (this.o.weight ?? 1) : c === 2 ? breeze : 0) * h * h;
        }
      }
    const { a, b, rest, k: stiff } = this.links;
    for (let r = 0; r < rounds; r++)
      for (let l = 0; l < a.length; l++) {
        const [p, q] = [a[l] * 3, b[l] * 3];
        const x = pos[q] - pos[p];
        const y = pos[q + 1] - pos[p + 1];
        const z = pos[q + 2] - pos[p + 2];
        const d = Math.sqrt(x * x + y * y + z * z) || 1e-6;
        const [fa, fb] = [free[a[l]], free[b[l]]];
        if (!(fa + fb)) continue;
        const s = (((d - rest[l]) / d) * stiff[l]) / (fa + fb);
        if (fa) {
          pos[p] += x * s;
          pos[p + 1] += y * s;
          pos[p + 2] += z * s;
        }
        if (fb) {
          pos[q] -= x * s;
          pos[q + 1] -= y * s;
          pos[q + 2] -= z * s;
        }
      }
    const hold = this.o.hold ?? 0;
    if (hold)
      for (let k = 0; k < nx * ny; k++)
        if (free[k]) {
          pos[k * 3] += ((this.uv[k * 2] - 0.5) * this.o.width * (1 - this.o.slack) - pos[k * 3]) * hold;
          pos[k * 3 + 1] += ((0.5 - this.uv[k * 2 + 1]) * this.o.height - pos[k * 3 + 1]) * hold;
        }
    if (this.rest) for (let k = 0; k < nx * ny; k++) if (free[k]) pos[k * 3 + 2] += (this.rest[k] - pos[k * 3 + 2]) * 0.12;
    // il muro è subito dietro
    const { wall } = this;
    for (let p = 2; p < pos.length; p += 3) if (pos[p] < wall) pos[p] = wall;
    this.collide?.(pos, prev, free);
    return energy / (nx * ny);
  }

  /** parte dalla posa di un altro telo uguale, già assestato */
  adopt(other: Cloth) {
    this.pos.set(other.pos);
    this.prev.set(other.prev);
  }

  settle(steps: number, rounds = 5) {
    for (let i = 0; i < steps; i++) this.step(rounds);
    this.shade();
  }

  /** normali e pieghe, da rifare quando il telo si è mosso */
  shade() {
    const { pos, normal, crease } = this;
    const { nx, ny } = this.o;
    const at = (i: number, j: number) => (Math.max(0, Math.min(ny - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))) * 3;
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const [l, r, t, d] = [at(i - 1, j), at(i + 1, j), at(i, j - 1), at(i, j + 1)];
        const [ax, ay, az] = [pos[r] - pos[l], pos[r + 1] - pos[l + 1], pos[r + 2] - pos[l + 2]];
        const [bx, by, bz] = [pos[t] - pos[d], pos[t + 1] - pos[d + 1], pos[t + 2] - pos[d + 2]];
        const [x, y, z] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
        const m = Math.hypot(x, y, z) || 1;
        const k = j * nx + i;
        normal.set([x / m, y / m, z / m], k * 3);
        const [l3, r3, t3, d3] = [at(i - 3, j), at(i + 3, j), at(i, j - 3), at(i, j + 3)];
        crease[k] = Math.max(0, Math.min(1, ((pos[l3 + 2] + pos[r3 + 2] + pos[t3 + 2] + pos[d3 + 2]) / 4 - pos[k * 3 + 2]) * 22));
      }
  }
}
