/** I solidi dei cinque campetti, del canestro, delle tribune, del pubblico e degli accessori. */
import { Mesh, upload, type Drawable, type V3 } from "@/components/scene/gl";
import { lathe } from "@/components/scene/mannequin";
import { BALL_R, BOARD, GYM, RIM_R, RIM_Y, TUBE } from "./sim";

export type Parts = Record<string, Drawable>;
type Box = [center: V3, size: V3, bevel: number];

const add = (m: Mesh, b: Mesh, move: V3 = [0, 0, 0], tag?: V3) => {
  const base = m.v.length / 8;
  for (let i = 0; i < b.v.length; i += 8) m.v.push(b.v[i] + move[0], b.v[i + 1] + move[1], b.v[i + 2] + move[2], b.v[i + 3], b.v[i + 4], b.v[i + 5], tag ? tag[0] : b.v[i + 6], tag ? tag[1] : b.v[i + 7]);
  for (const k of b.i) m.i.push(k + base);
  return m;
};
const boxes = (list: Box[]) => list.reduce((m, [c, s, bevel]) => add(m, new Mesh().box(s[0], s[1], s[2], bevel), c), new Mesh());
/** ruota i vertici di 90° attorno a x: un arto che pende diventa disteso in avanti */
const tilt = (m: Mesh, deg: number) => {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  for (let i = 0; i < m.v.length; i += 8)
    for (const o of [0, 3]) {
      const [y, z] = [m.v[i + o + 1], m.v[i + o + 2]];
      m.v[i + o + 1] = c * y - s * z;
      m.v[i + o + 2] = s * y + c * z;
    }
  return m;
};

const quadMesh = (o: V3, u: V3, v: V3, n: V3, tu = 1, tv = 1) => {
  const m = new Mesh();
  const p = (a: number, b: number): V3 => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b];
  m.quad(m.vert(p(0, 0), n, 0, tv), m.vert(p(1, 0), n, tu, tv), m.vert(p(1, 1), n, tu, 0), m.vert(p(0, 1), n, 0, 0));
  return m;
};

/** le file delle tribune: quanto sono alte e dove stanno */
const ROW = { y: 0.42, z: -2.72, deep: 0.62 };
const SIDES: [number, number][] = [[-8.6, -1.35], [1.35, 8.6]];
export const seats = (rows: number) => {
  const out: V3[] = [];
  for (let r = 0; r < Math.max(1, rows); r++)
    for (const [a, b] of SIDES)
      for (let i = 0; i < 11; i++) out.push([a + 0.4 + ((b - a - 0.8) * i) / 10, rows ? ROW.y * r : 0, ROW.z - ROW.deep * r]);
  // si riempie prima vicino al canestro, un po' alla rinfusa
  return out.map((p, i) => ({ p, k: Math.abs(p[0]) * 0.35 + ((i * 0.618) % 1) * 2.4 - p[1] * 0.5 })).sort((x, y) => x.k - y.k).map((x) => x.p);
};
export const CROWD_SIZE = [0, 5, 16, 36, 66];

/** Un manichino seduto: poche facce, perché ce ne sono tanti. x della texture: 0 legno, 1 maglia, 2 braccia */
export function spectator() {
  const m = new Mesh();
  const egg: [number, number][] = Array.from({ length: 9 }, (_, k) => {
    const t = (k / 8) * Math.PI;
    return [0.158 * Math.cos(t), Math.max(0.002, 0.118 * Math.sin(t) * (1 + 0.13 * Math.cos(t)))];
  });
  add(m, lathe(egg, 10), [0, 1.36, 0], [0, 0, 0]);
  add(m, lathe([[0.1, 0.045], [-0.05, 0.05]], 8), [0, 1.16, 0], [0, 0, 0]);
  add(m, lathe([[0.02, 0.05], [0, 0.17], [-0.05, 0.225], [-0.2, 0.225], [-0.42, 0.185], [-0.58, 0.2]], 12, 0.62), [0, 1.09, 0], [1, 0, 0]);
  for (const s of [-1, 1]) {
    // cosce in avanti, stinchi giù; il pubblico guarda verso +z
    add(m, tilt(lathe([[0, 0.078], [-0.4, 0.056]], 8), -90), [s * 0.1, 0.5, 0.04], [0, 0, 0]);
    add(m, lathe([[0, 0.054], [-0.42, 0.034]], 8), [s * 0.1, 0.48, 0.44], [0, 0, 0]);
    add(m, new Mesh().box(0.09, 0.06, 0.2, 0.02), [s * 0.1, 0.03, 0.5], [0, 0, 0]);
    add(m, lathe([[0, 0.05], [-0.28, 0.036]], 8), [s * 0.25, 1.03, 0], [2, 1.02, 0]);
    add(m, tilt(lathe([[0, 0.036], [-0.27, 0.026]], 8), -62), [s * 0.25, 0.76, 0], [2, 1.02, 0]);
  }
  return m;
}

export function buildParts(gl: WebGL2RenderingContext): Parts {
  const parts: Parts = {};
  const quad = (name: string, ...a: Parameters<typeof quadMesh>) => (parts[name] = upload(gl, quadMesh(...a)));
  const solid = (name: string, m: Mesh) => (parts[name] = upload(gl, m));
  const { back, side, front, top } = GYM;
  const deep = front - back;
  quad("floor", [-side, 0, front], [side * 2, 0, 0], [0, 0, -deep], [0, 1, 0]);
  quad("roof", [-side, top, back], [side * 2, 0, 0], [0, 0, deep], [0, -1, 0]);
  quad("wallBack", [-side, 0, back], [side * 2, 0, 0], [0, top, 0], [0, 0, 1]);
  quad("wallLeft", [-side, 0, front], [0, 0, -deep], [0, top, 0], [1, 0, 0]);
  quad("wallRight", [side, 0, back], [0, 0, deep], [0, top, 0], [-1, 0, 0]);
  const RAIL = 1.05;
  quad("rail", [-side, 0, back + 0.35], [side * 2, 0, 0], [0, RAIL, 0], [0, 0, 1], (side * 2) / (RAIL * 1.846), 1);
  // il cielo: un foglio enorme davanti alla telecamera, si colora con la direzione in cui si guarda
  quad("sky", [-1, -1, 0], [2, 0, 0], [0, 2, 0], [0, 0, 1]);

  // ---- cortile: muro basso con le case dietro e i panni stesi
  quad("lowBrick", [-side, 0, back], [side * 2, 0, 0], [0, 3.1, 0], [0, 0, 1]);
  solid("coping", boxes([[[0, 3.14, back - 0.08], [side * 2, 0.1, 0.36], 0.02]]));
  quad("houses", [-26, 0, -10.5], [52, 0, 0], [0, 13.5, 0], [0, 0, 1]);
  quad("housesLeft", [-side - 1.5, 0, front], [0, 0, -40], [0, 13, 0], [1, 0, 0]);
  quad("housesRight", [side + 1.5, 0, front - 40], [0, 0, 40], [0, 13, 0], [-1, 0, 0]);
  solid("rope", new Mesh().tube(Array.from({ length: 17 }, (_, i): V3 => [-8 + i, 6.1 - 0.5 * (1 - ((i - 8) / 8) ** 2), -8.6]), 0.012, 5));
  const cloth = (x: number, w: number, h: number) => {
    const m = new Mesh();
    const y = 6.1 - 0.5 * (1 - (x / 8) ** 2);
    const N = 10;
    for (let i = 0; i <= N; i++)
      for (const j of [0, 1]) {
        const u = i / N;
        m.vert([x + (u - 0.5) * w * (1 - 0.05 * j), y - j * h - 0.05 * Math.sin(u * 9 + x) * j, -8.58 + 0.06 * Math.sin(u * 14 + x * 3)], [0, 0, 1], u, 1 - j);
      }
    for (let i = 0; i < N; i++) m.quad(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    return m;
  };
  [[-4.6, 1.5, 1.7], [-2.7, 0.8, 1], [-1.4, 1, 1.3], [1.2, 1.7, 1.9], [3.1, 0.8, 0.9], [4.6, 1.2, 1.5]].forEach(([x, w, h], i) => solid(`cloth${i}`, cloth(x, w, h)));

  // ---- Itaca: muretto a secco
  solid("dryWall", boxes([
    [[0, 0.42, back - 0.25], [side * 2 + 1, 0.84, 0.5], 0.05],
    [[-side - 0.25, 0.42, 6], [0.5, 0.84, 21], 0.05],
    [[side + 0.25, 0.42, 6], [0.5, 0.84, 21], 0.05],
  ]));
  // ---- tetti: parapetto con la copertina
  quad("parapet", [-side, 0, back], [side * 2, 0, 0], [0, 1.02, 0], [0, 0, 1]);
  quad("parapetL", [-side, 0, front], [0, 0, -deep], [0, 1.02, 0], [1, 0, 0]);
  quad("parapetR", [side, 0, back], [0, 0, deep], [0, 1.02, 0], [-1, 0, 0]);
  solid("parapetTop", boxes([[[0, 1.06, back - 0.1], [side * 2 + 0.6, 0.09, 0.4], 0.02], [[-side - 0.1, 1.06, 11.5], [0.4, 0.09, deep], 0.02], [[side + 0.1, 1.06, 11.5], [0.4, 0.09, deep], 0.02]]));
  // ---- ponte: torri dietro al canestro, cavi che scendono ai lati, corrimano
  {
    const m = new Mesh();
    const T = 11.4;
    const z = back - 5;
    for (const s of [-1, 1]) {
      m.tube([[s * 6.4, -9, z], [s * 5, 0, z], [s * 0.42, T, z]], 0.3, 12);
      m.tube([[s * 3.2, 4.45, z], [0, 4.45, z]], 0.17, 10);
    }
    m.tube([[0, T - 1.2, z], [0, T + 1.6, z]], 0.2, 12);
    add(m, new Mesh().box(side * 2, 0.4, 14, 0.05), [0, -0.21, back - 7]);
    solid("towers", m);
    const w = new Mesh();
    for (const s of [-1, 1]) {
      const cable = (k: number): V3 => {
        const u = k / 26;
        return [s * (0.4 + (side - 0.3) * Math.min(1, u * 3.4) ** 0.75), 1.5 + (T - 1.7) * (1 - u) ** 2.6, z + u * (front - z)];
      };
      w.tube(Array.from({ length: 53 }, (_, k) => cable(k / 2)), 0.075, 8);
      // gli altri cavi si aprono a ventaglio dalla cima, come nel logo
      for (const x of [1.7, 3.4, 5.2, 7]) w.tube([[s * 0.35, T - 0.3 - x * 0.12, z], [s * x, 0.1, back - 0.4]], 0.032, 6);
      for (let k = 5; k < 26; k++) {
        const c = cable(k);
        w.tube([c, [s * (side + 0.12), 0, c[2]]], 0.028, 5);
      }
      w.tube([[s * (side + 0.12), 1.05, back], [s * (side + 0.12), 1.05, front]], 0.055, 8);
      w.tube([[s * (side + 0.12), 0.55, back], [s * (side + 0.12), 0.55, front]], 0.035, 6);
    }
    w.tube([[-side, 1.05, back], [side, 1.05, back]], 0.055, 8).tube([[-side, 0.55, back], [side, 0.55, back]], 0.035, 6);
    for (let x = -side; x <= side; x += 1.5) w.tube([[x, 0, back], [x, 1.05, back]], 0.035, 6);
    solid("cables", w);
  }

  // ---- il canestro. Tutto a partire dal centro del ferro (0, RIM_Y, 0)
  const z = BOARD.z - BOARD.thick / 2;
  const mid = (BOARD.y0 + BOARD.y1) / 2;
  const tall = BOARD.y1 - BOARD.y0;
  const E = 0.045;
  solid("glass", boxes([[[0, mid, z], [1.76, tall - 0.04, 0.012], 0.002]]));
  solid("board", boxes([[[0, mid, z], [1.8, tall, 0.045], 0.006]]));
  solid("frame", boxes([[[0, BOARD.y1 - E / 2, z], [1.8, E, 0.05], 0.008], [[-0.9 + E / 2, mid, z], [E, tall, 0.05], 0.008], [[0.9 - E / 2, mid, z], [E, tall, 0.05], 0.008], [[0, BOARD.y0 + E / 2, z], [1.8, E, 0.05], 0.008]]));
  const S = 0.05;
  const f = z + 0.026;
  solid("square", boxes([[[0, 3.5 - S / 2, f], [0.59, S, 0.008], 0.002], [[0, 3.05 + S / 2, f], [0.59, S, 0.008], 0.002], [[-0.295 + S / 2, 3.275, f], [S, 0.45, 0.008], 0.002], [[0.295 - S / 2, 3.275, f], [S, 0.45, 0.008], 0.002]]));
  // il logo, in alto a destra e a sinistra sul vetro
  const LW = 0.42;
  const logo = new Mesh();
  for (const x of [-0.8, 0.8 - LW]) add(logo, quadMesh([x, 3.52, z + 0.012], [LW, 0, 0], [0, LW * 0.742, 0], [0, 0, 1]));
  solid("logo", logo);
  solid("pads", boxes([[[0, BOARD.y0, z], [1.86, 0.08, 0.09], 0.03], [[-0.9, BOARD.y0 + 0.17, z], [0.07, 0.38, 0.09], 0.03], [[0.9, BOARD.y0 + 0.17, z], [0.07, 0.38, 0.09], 0.03]]));
  const ring: V3[] = Array.from({ length: 49 }, (_, k) => {
    const a = (k / 48) * Math.PI * 2;
    return [Math.cos(a) * RIM_R, RIM_Y, Math.sin(a) * RIM_R];
  });
  solid("rim", new Mesh().tube(ring, TUBE, 10).tube([[-0.07, RIM_Y - 0.03, -0.2], [-0.07, RIM_Y - 0.09, BOARD.z]], 0.009, 8).tube([[0.07, RIM_Y - 0.03, -0.2], [0.07, RIM_Y - 0.09, BOARD.z]], 0.009, 8));
  solid("bracket", boxes([[[0, RIM_Y - 0.04, -0.3], [0.16, 0.1, 0.17], 0.012]]));
  solid("arm", new Mesh()
    .tube([[-0.28, 3.1, -0.46], [-0.1, 2.75, -2.2]], 0.032, 10)
    .tube([[0.28, 3.1, -0.46], [0.1, 2.75, -2.2]], 0.032, 10)
    .tube([[0, 3.75, -0.46], [0, 3.1, -2.2]], 0.032, 10)
    .tube([[-0.4, 3.75, -0.46], [0.4, 3.75, -0.46]], 0.025, 8)
    .tube([[-0.4, 3.1, -0.46], [0.4, 3.1, -0.46]], 0.025, 8));
  solid("post", boxes([[[0, 2.62, -2.3], [0.17, 1.4, 0.17], 0.02]]));
  solid("pillar", boxes([[[0, 1.08, -2.3], [0.44, 2.16, 0.44], 0.07]]));
  solid("pole", new Mesh().tube([[0, 0, -2.3], [0, 3.3, -2.3]], 0.085, 16));
  solid("ball", new Mesh().sphere(BALL_R, 26));

  // ---- tribune: panche di legno su cavalletti
  for (let rows = 1; rows <= 3; rows++) {
    const wood: Box[] = [];
    const steel: Box[] = [];
    for (let r = 0; r < rows; r++)
      for (const [a, b] of SIDES) {
        const y = ROW.y * r;
        const zz = ROW.z - ROW.deep * r;
        wood.push([[(a + b) / 2, y + 0.43, zz - 0.02], [b - a, 0.05, 0.3], 0.01]);
        if (r) wood.push([[(a + b) / 2, y - 0.02, zz + 0.42], [b - a, 0.045, 0.42], 0.01]);
        for (let x = a + 0.35; x < b; x += 1.6) steel.push([[x, (y + 0.4) / 2, zz - 0.02], [0.05, y + 0.4, 0.05], 0.008]);
      }
    solid(`stand${rows}`, boxes(wood));
    solid(`legs${rows}`, boxes(steel));
  }
  // ---- fari: palo, testa e lampade
  const lamps: Box[] = [];
  const poles = new Mesh();
  for (const s of [-1, 1]) {
    poles.tube([[s * 7.9, 0, -3.5], [s * 7.9, 6.9, -3.5]], 0.07, 10);
    lamps.push([[s * 7.62, 6.9, -3.36], [0.5, 0.3, 0.03], 0.01], [[s * 7.02, 6.9, -3.36], [0.5, 0.3, 0.03], 0.01]);
    add(poles, boxes([[[s * 7.35, 6.9, -3.45], [1.3, 0.42, 0.14], 0.02]]));
  }
  solid("poles", poles);
  solid("lamps", boxes(lamps));

  // ---- accessori, nel sistema della testa (centro dell'uovo) e del piede
  solid("shoe", lathe([[0.078, 0.02], [0.05, 0.05], [0, 0.06], [-0.09, 0.062], [-0.16, 0.05], [-0.19, 0.012]], 18, 0.78));
  // suola e calzino: il piede è disteso, quindi +z è verso terra e −z verso la caviglia
  const sole = add(new Mesh(), lathe([[0.084, 0.02], [0.055, 0.054], [0, 0.066], [-0.09, 0.068], [-0.165, 0.055], [-0.198, 0.014]], 18, 0.4), [0, 0, 0.024]);
  add(sole, tilt(lathe([[0.15, 0.036], [0.145, 0.043], [0.03, 0.047], [0, 0.05]], 14), -90), [0, 0.012, -0.03]);
  solid("sole", sole);
  const band = lathe([[0.03, 0.121], [0.024, 0.129], [-0.024, 0.133], [-0.03, 0.126]], 28);
  solid("fascia", add(new Mesh(), band, [0, 0.052, 0]));
  {
    const crown = lathe([[0.036, 0.119], [0.036, 0.129], [-0.022, 0.134], [-0.022, 0.121]], 30);
    const m = add(new Mesh(), crown, [0, 0.088, 0]);
    const gems = new Mesh();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spike = lathe([[0.1, 0.002], [0.05, 0.017], [0, 0.036]], 6, 0.35);
      const s = new Mesh();
      add(s, spike);
      const [c, n] = [Math.cos(a), Math.sin(a)];
      for (let k = 0; k < s.v.length; k += 8)
        for (const o of [0, 3]) {
          const [x, zz] = [s.v[k + o], s.v[k + o + 2]];
          s.v[k + o] = n * x + c * zz;
          s.v[k + o + 2] = -c * x + n * zz;
        }
      add(m, s, [c * 0.124, 0.118, n * 0.124]);
      add(gems, new Mesh().sphere(0.0125, 6), [c * 0.124, 0.22, n * 0.124]);
      add(gems, new Mesh().sphere(0.0115, 6), [c * 0.133, 0.095, n * 0.133]);
    }
    solid("corona", m);
    solid("gemme", gems);
  }
  solid("colbacco", add(new Mesh(), lathe([[0.17, 0.004], [0.168, 0.09], [0.13, 0.152], [0.06, 0.168], [0, 0.163], [-0.03, 0.14]], 30), [0, 0.055, 0]));
  {
    // tricorno: la tesa si alza in tre punti
    const m = new Mesh();
    const [N, R] = [48, 8];
    const at = (i: number, j: number): V3 => {
      const a = (i / N) * Math.PI * 2 + Math.PI / 2;
      const u = j / R;
      const fold = Math.pow(Math.abs(Math.cos(1.5 * (a - Math.PI / 2))), 1.4);
      const r = 0.118 + u * (0.075 + 0.105 * fold);
      return [Math.cos(a) * r, 0.055 + u * u * (0.165 * (1 - fold)) + 0.01 * u, Math.sin(a) * r];
    };
    for (let j = 0; j <= R; j++)
      for (let i = 0; i <= N; i++) {
        const [p, q, s] = [at(i, j), at(i + 1, j), at(i, Math.min(R, j + 1))];
        const o = at(i, Math.max(0, j - 1));
        const du: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        const dv: V3 = [s[0] - o[0], s[1] - o[1], s[2] - o[2]];
        const n: V3 = [dv[1] * du[2] - dv[2] * du[1], dv[2] * du[0] - dv[0] * du[2], dv[0] * du[1] - dv[1] * du[0]];
        const l = Math.hypot(...n) || 1;
        m.vert(p, [n[0] / l, n[1] / l, n[2] / l], i / N, j / R);
      }
    for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) m.quad(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i);
    add(m, lathe([[0.125, 0.004], [0.115, 0.06], [0.07, 0.108], [0, 0.122]], 26), [0, 0.055, 0]);
    solid("tricorno", m);
    const edge: V3[] = Array.from({ length: N + 1 }, (_, i) => at(i, R));
    solid("gallone", new Mesh().tube(edge, 0.006, 6));
  }
  {
    // casco da bici: calotta con le prese d'aria scure
    solid("casco", add(new Mesh(), lathe([[0.158, 0.004], [0.145, 0.07], [0.1, 0.128], [0.03, 0.148], [-0.012, 0.146], [-0.014, 0.12]], 30, 1.16), [0, 0.03, 0]));
    const vents = new Mesh();
    for (const x of [-0.075, 0, 0.075])
      vents.tube(Array.from({ length: 9 }, (_, k): V3 => {
        const a = 0.55 + (k / 8) * 2.05;
        const flat = Math.sqrt(1 - (x / 0.16) ** 2);
        return [x, 0.03 + Math.sin(a) * 0.156 * flat, Math.cos(a) * 0.17 * flat];
      }), 0.013, 6);
    solid("prese", vents);
  }
  return parts;
}
