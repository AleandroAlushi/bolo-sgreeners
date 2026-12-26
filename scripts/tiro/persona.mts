/**
 * Prepara il giocatore del gioco del tiro da un modello umano libero (CC0, "Man Base Mesh" di Grab3D):
 * riconosce pelle, capelli, maglia e pantaloncini dai colori, toglie le maniche, fa le scarpe dai piedi,
 * riduce i triangoli e scrive public/gioco/persona.bin (chi tira) e pubblico.bin (chi guarda, seduto).
 * Uso: npx tsx scripts/tiro/persona.mts ~/.cache/sg-modelli/man/man-base-character-rigged.glb
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { BONES, pose, type FootPose, type HandPose, type Joints } from "../../src/game/tiro/human";

type V = [number, number, number];
const file = readFileSync(process.argv[2]);
const jl = file.readUInt32LE(12);
const j = JSON.parse(file.subarray(20, 20 + jl).toString());
const bin = file.subarray(28 + jl);

function read(i: number) {
  const a = j.accessors[i];
  const v = j.bufferViews[a.bufferView];
  const size = ({ 5126: 4, 5125: 4, 5123: 2, 5121: 1 } as Record<number, number>)[a.componentType];
  const n = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 } as Record<string, number>)[a.type];
  const out = new Float64Array(a.count * n);
  const step = v.byteStride ?? size * n;
  const at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  for (let k = 0; k < a.count; k++)
    for (let q = 0; q < n; q++) {
      const p = at + k * step + q * size;
      out[k * n + q] = a.componentType === 5126 ? bin.readFloatLE(p) : a.componentType === 5125 ? bin.readUInt32LE(p) : a.componentType === 5123 ? bin.readUInt16LE(p) : bin[p];
    }
  if (a.normalized) for (let k = 0; k < out.length; k++) out[k] /= size === 1 ? 255 : 65535;
  return out;
}
const prim = j.meshes[0].primitives[0];
const P = read(prim.attributes.POSITION);
const T = read(prim.attributes.TEXCOORD_0);
const J = read(prim.attributes.JOINTS_0);
const W = read(prim.attributes.WEIGHTS_0);
const I = read(prim.indices);
const skin = j.skins[0];
const names: string[] = skin.joints.map((k: number) => j.nodes[k].name);
const ibm = read(skin.inverseBindMatrices);

// ---- giunture nella posa di partenza: l'inversa della matrice di legame (rotazione con scala)
const joints: Record<string, V> = {};
names.forEach((n, k) => {
  const m = ibm.subarray(k * 16, k * 16 + 16);
  // risolve M·x = −t con le colonne ortogonali
  const col = (c: number): V => [m[c * 4], m[c * 4 + 1], m[c * 4 + 2]];
  const t: V = [m[12], m[13], m[14]];
  joints[n] = [0, 1, 2].map((c) => {
    const v = col(c);
    return -(v[0] * t[0] + v[1] * t[1] + v[2] * t[2]) / (v[0] ** 2 + v[1] ** 2 + v[2] ** 2);
  }) as V;
});

// ---- colori
const base = j.materials[0].pbrMetallicRoughness.baseColorTexture.index;
const iv = j.bufferViews[j.images[j.textures[base].source].bufferView];
const tex = await sharp(bin.subarray(iv.byteOffset ?? 0, (iv.byteOffset ?? 0) + iv.byteLength)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const color = (u: number, v: number): V => {
  const x = Math.min(tex.info.width - 1, Math.max(0, Math.floor(u * tex.info.width)));
  const y = Math.min(tex.info.height - 1, Math.max(0, Math.floor(v * tex.info.height)));
  const o = (y * tex.info.width + x) * 3;
  return [tex.data[o], tex.data[o + 1], tex.data[o + 2]];
};

// ---- stessi punti, un vertice solo
const seen = new Map<string, number>();
const map = new Int32Array(P.length / 3);
const pos: V[] = [];
const col: V[] = [];
const cnt: number[] = [];
const wts: Map<number, number>[] = [];
for (let i = 0; i < map.length; i++) {
  const key = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`;
  let k = seen.get(key);
  if (k === undefined) {
    k = pos.length;
    seen.set(key, k);
    pos.push([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
    col.push([0, 0, 0]);
    cnt.push(0);
    const w = new Map<number, number>();
    for (let q = 0; q < 4; q++) if (W[i * 4 + q] > 0) w.set(J[i * 4 + q], (w.get(J[i * 4 + q]) ?? 0) + W[i * 4 + q]);
    wts.push(w);
  }
  map[i] = k;
  const c = color(T[i * 2], T[i * 2 + 1]);
  for (let q = 0; q < 3; q++) col[k][q] += c[q];
  cnt[k]++;
}
col.forEach((c, k) => c.forEach((_, q) => (c[q] /= cnt[k])));
const tri: [number, number, number][] = [];
for (let i = 0; i < I.length; i += 3) {
  const t: [number, number, number] = [map[I[i]], map[I[i + 1]], map[I[i + 2]]];
  if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) tri.push(t);
}
console.log("vertici", pos.length, "triangoli", tri.length);
if (process.env.INFO) {
  for (const n in joints) console.log(n, joints[n].map((v) => v.toFixed(3)).join(" "));
  // colori per altezza, per capire dove finiscono i vestiti
  for (let y = 0; y < 1.8; y += 0.1) {
    const s = pos.map((p, k) => k).filter((k) => pos[k][1] >= y && pos[k][1] < y + 0.1);
    const g: Record<string, number> = {};
    s.forEach((k) => {
      const c = col[k].map((v) => Math.round(v / 32) * 32).join("/");
      g[c] = (g[c] ?? 0) + 1;
    });
    console.log(y.toFixed(1), Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c, n]) => `${c}:${n}`).join("  "));
  }
  process.exit(0);
}

// ---- il gioco guarda verso −z: mezzo giro
for (const p of pos) [p[0], p[2]] = [-p[0], -p[2]];
for (const n in joints) joints[n] = [-joints[n][0], joints[n][1], -joints[n][2]];

/** 0 pelle, 1 maglia, 2 pantaloncini, 3 capelli, 4 scarpe, 5 calzini */
const N = pos.length;
const near: Set<number>[] = Array.from({ length: N }, () => new Set());
for (const [a, b, c] of tri) for (const [x, y] of [[a, b], [b, c], [c, a]]) near[x].add(y), near[y].add(x);
let kind = Uint8Array.from(pos.map((p, k) => {
  const [r, g, b] = col[k];
  const lum = (r + g + b) / 3;
  if (p[1] > 1.5) return lum < 118 && p[1] > 1.56 ? 3 : 0;
  if (r - b > 42) return 0;
  if (p[1] > 0.5 && p[1] < 1.03 && lum < 104 && Math.abs(p[0]) < 0.34) return 2;
  return p[1] > 0.9 && lum > 90 && r - b < 42 ? 1 : 0;
}));
/** ognuno prende il tipo della maggioranza dei vicini: via le macchie */
const vote = (times: number, only?: (p: V) => boolean) => {
  for (let t = 0; t < times; t++) {
    const next = kind.slice();
    for (let k = 0; k < N; k++) {
      if (only && !only(pos[k])) continue;
      const c = [0, 0, 0, 0, 0, 0];
      c[kind[k]] += 1.5;
      for (const q of near[k]) c[kind[q]]++;
      next[k] = c.indexOf(Math.max(...c));
    }
    kind = next;
  }
};
vote(10);

const smooth = (list: number[], times: number, strength = 0.5) => {
  const set = new Set(list);
  for (let t = 0; t < times; t++) {
    const next = list.map((k): V => {
      const m: V = [0, 0, 0];
      for (const q of near[k]) for (let i = 0; i < 3; i++) m[i] += pos[q][i] / near[k].size;
      return pos[k].map((v, i) => v + (m[i] - v) * strength) as V;
    });
    list.forEach((k, i) => (pos[k] = next[i]));
  }
  return set;
};
function normals() {
  const n: V[] = pos.map(() => [0, 0, 0]);
  for (const [a, b, c] of tri) {
    const [p, q, r] = [pos[a], pos[b], pos[c]];
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const k of [a, b, c]) for (let i = 0; i < 3; i++) n[k][i] += m[i];
  }
  return n.map((v) => {
    const l = Math.hypot(...v) || 1;
    return [v[0] / l, v[1] / l, v[2] / l] as V;
  });
}
const all = pos.map((_, k) => k);
const weight = (k: number, ...b: string[]) => b.reduce((s, n) => s + (wts[k].get(names.indexOf(n)) ?? 0), 0);

// ---- via le maniche: la stoffa sul braccio rientra fino alla pelle, l'orlo si spiana
{
  const n = normals();
  const sleeve = all.filter((k) => kind[k] === 1 && Math.abs(pos[k][0]) > 0.17 && pos[k][1] > 1.1);
  for (const k of sleeve) {
    const f = Math.min(1, Math.max(0, (Math.abs(pos[k][0]) - 0.17) / 0.07));
    pos[k] = pos[k].map((v, i) => v - n[k][i] * 0.011 * f) as V;
  }
  const hem = all.filter((k) => Math.abs(pos[k][0]) > 0.19 && Math.abs(pos[k][0]) < 0.36 && pos[k][1] > 1.13 && pos[k][1] < 1.4 && weight(k, "LeftArm", "RightArm", "LeftForeArm", "RightForeArm") > 0.4);
  smooth(hem, 160, 0.6);
}
// ---- scarpe e calzini dai piedi
{
  const ankle = 0.125;
  const foot = all.filter((k) => pos[k][1] < ankle && kind[k] === 0);
  // le dita spariscono: prima si gonfia, poi si spiana molto
  let n = normals();
  for (const k of foot) pos[k] = pos[k].map((v, i) => v + n[k][i] * 0.012) as V;
  smooth(foot, 120, 0.6);
  n = normals();
  for (const k of foot) {
    const f = Math.min(1, (ankle - pos[k][1]) / 0.03);
    pos[k] = pos[k].map((v, i) => v + n[k][i] * 0.015 * f) as V;
    // la suola è piatta e più bassa del piede
    if (pos[k][1] < 0.012) pos[k][1] = -0.022;
    kind[k] = 4;
  }
  smooth(foot.filter((k) => pos[k][1] > -0.015), 6, 0.5);
  for (const k of all) if (kind[k] === 0 && pos[k][1] >= ankle && pos[k][1] < 0.235) kind[k] = 5;
  n = normals();
  for (const k of all) if (kind[k] === 5) pos[k] = pos[k].map((v, i) => v + n[k][i] * 0.004) as V;
}
for (const p of pos) p[1] += 0.022;
for (const b in joints) joints[b][1] += 0.022;

// ---- sfumature della pelle e dei capelli, rispetto al loro colore medio: la carnagione la sceglie il gioco
const shade: V[] = (() => {
  const mean = [0, 1, 2, 3, 4, 5].map((t) => {
    const l = all.filter((k) => kind[k] === t);
    return [0, 1, 2].map((i) => l.reduce((s, k) => s + col[k][i], 0) / Math.max(1, l.length)) as V;
  });
  return col.map((c, k) => (kind[k] === 0 || kind[k] === 3 ? (c.map((v, i) => Math.min(1.99, v / mean[kind[k]][i])) as V) : [1, 1, 1]));
})();

// ---------------------------------------------------------------- meno triangoli: errore quadratico (Garland-Heckbert)
interface Lod {
  pos: V[];
  nor: V[];
  shade: V[];
  wts: Map<number, number>[];
  tri: [number, number, number][];
  kind: number[];
}
function reduce(target: number, care: (p: V, t: number) => number): Lod {
  const P2 = pos.map((p) => [...p] as V);
  const N2 = normals();
  const S2 = shade.map((c) => [...c] as V);
  const W2 = wts.map((w) => new Map(w));
  const T2 = tri.map((t) => [...t] as [number, number, number]);
  const alive = new Uint8Array(T2.length).fill(1);
  const tk = T2.map((t) => {
    const k = t.map((v) => kind[v]);
    return k[0] === k[1] || k[0] === k[2] ? k[0] : k[1];
  });
  const of: Set<number>[] = P2.map(() => new Set());
  T2.forEach((t, i) => t.forEach((v) => of[v].add(i)));
  const Q = P2.map(() => new Float64Array(10));
  const plane = (q: Float64Array, a: number, b: number, c: number, d: number, w: number) => {
    const v = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
    for (let i = 0; i < 10; i++) q[i] += v[i] * w;
  };
  const edges = new Map<string, number[]>();
  T2.forEach((t, i) => {
    const [p, q, r] = t.map((v) => P2[v]);
    const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
    const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...m) || 1e-12;
    const n = m.map((x) => x / l);
    const w = l * care(p, tk[i]);
    t.forEach((k) => plane(Q[k], n[0], n[1], n[2], -(n[0] * p[0] + n[1] * p[1] + n[2] * p[2]), w));
    for (const [x, y] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
      const key = x < y ? `${x},${y}` : `${y},${x}`;
      edges.set(key, [...(edges.get(key) ?? []), i]);
    }
  });
  // il confine fra due vestiti non si sposta
  const border = new Uint8Array(P2.length);
  for (const [key, l] of edges) {
    if (l.length === 2 && tk[l[0]] === tk[l[1]]) continue;
    const [x, y] = key.split(",").map(Number);
    border[x] = border[y] = 1;
    const e = [P2[y][0] - P2[x][0], P2[y][1] - P2[x][1], P2[y][2] - P2[x][2]];
    const n0 = N2[x];
    const m = [e[1] * n0[2] - e[2] * n0[1], e[2] * n0[0] - e[0] * n0[2], e[0] * n0[1] - e[1] * n0[0]];
    const l2 = Math.hypot(...m) || 1e-12;
    const n = m.map((v) => v / l2);
    const w = Math.hypot(...e) ** 2 * 60;
    for (const k of [x, y]) plane(Q[k], n[0], n[1], n[2], -(n[0] * P2[x][0] + n[1] * P2[x][1] + n[2] * P2[x][2]), w);
  }
  const err = (q: Float64Array, r: Float64Array, p: V) => {
    const [x, y, z] = p;
    const s = (i: number) => q[i] + r[i];
    return s(0) * x * x + 2 * s(1) * x * y + 2 * s(2) * x * z + 2 * s(3) * x + s(4) * y * y + 2 * s(5) * y * z + 2 * s(6) * y + s(7) * z * z + 2 * s(8) * z + s(9);
  };
  // coda con priorità
  const heap: { c: number; a: number; b: number; t: number; va: number; vb: number }[] = [];
  const ver = new Uint32Array(P2.length);
  const push = (x: (typeof heap)[0]) => {
    let i = heap.push(x) - 1;
    while (i) {
      const u = (i - 1) >> 1;
      if (heap[u].c <= heap[i].c) break;
      [heap[u], heap[i]] = [heap[i], heap[u]];
      i = u;
    }
  };
  const pop = () => {
    const top = heap[0];
    const e = heap.pop()!;
    if (heap.length) {
      heap[0] = e;
      for (let i = 0; ; ) {
        const l = i * 2 + 1;
        let m = i;
        if (l < heap.length && heap[l].c < heap[m].c) m = l;
        if (l + 1 < heap.length && heap[l + 1].c < heap[m].c) m = l + 1;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const offer = (a: number, b: number) => {
    if (border[a] !== border[b]) {
      // chi sta sul confine resta fermo
      const t = border[a] ? 0 : 1;
      return push({ c: err(Q[a], Q[b], t ? P2[b] : P2[a]) + 1e-12, a, b, t, va: ver[a], vb: ver[b] });
    }
    let best = { c: Infinity, t: 0 };
    for (const t of [0, 0.5, 1]) {
      const c = err(Q[a], Q[b], mix(P2[a], P2[b], t));
      if (c < best.c) best = { c, t };
    }
    push({ ...best, a, b, va: ver[a], vb: ver[b] });
  };
  for (const key of edges.keys()) {
    const [a, b] = key.split(",").map(Number);
    offer(a, b);
  }
  let left = T2.length;
  while (left > target && heap.length) {
    const e = pop();
    if (e.va !== ver[e.a] || e.vb !== ver[e.b]) continue;
    const { a, b } = e;
    const at = mix(P2[a], P2[b], e.t);
    // niente triangoli che si rovesciano
    let ok = true;
    for (const [v, w] of [[a, b], [b, a]])
      for (const i of of[v]) {
        const t = T2[i];
        if (t.includes(w)) continue;
        const q = t.map((k) => P2[k]);
        const s = t.map((k) => (k === v ? at : P2[k]));
        const nn = (p: V[]) => {
          const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]];
          const z = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
          return [u[1] * z[2] - u[2] * z[1], u[2] * z[0] - u[0] * z[2], u[0] * z[1] - u[1] * z[0]];
        };
        const [m, n] = [nn(q), nn(s)];
        if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0.2 * Math.hypot(...m) * Math.hypot(...n)) ok = false;
      }
    if (!ok) continue;
    P2[a] = at;
    N2[a] = mix(N2[a], N2[b], e.t);
    S2[a] = mix(S2[a], S2[b], e.t);
    const w = new Map<number, number>();
    W2[a].forEach((v, k) => w.set(k, v * (1 - e.t)));
    W2[b].forEach((v, k) => w.set(k, (w.get(k) ?? 0) + v * e.t));
    W2[a] = w;
    for (let i = 0; i < 10; i++) Q[a][i] += Q[b][i];
    border[a] |= border[b];
    ver[a]++;
    ver[b]++;
    for (const i of of[b]) {
      const t = T2[i];
      if (t.includes(a)) {
        alive[i] = 0;
        left--;
        t.forEach((k) => k !== b && of[k].delete(i));
      } else {
        t[t.indexOf(b)] = a;
        of[a].add(i);
      }
    }
    of[b].clear();
    const ring = new Set<number>();
    for (const i of of[a]) for (const k of T2[i]) if (k !== a) ring.add(k);
    for (const k of ring) offer(a, k);
  }
  // un vertice per ogni coppia (punto, vestito): il bordo fra maglia e pelle resta netto
  const out: Lod = { pos: [], nor: [], shade: [], wts: [], tri: [], kind: [] };
  const id = new Map<string, number>();
  T2.forEach((t, i) => {
    if (!alive[i]) return;
    out.tri.push(t.map((k) => {
      const key = `${k},${tk[i]}`;
      let v = id.get(key);
      if (v === undefined) {
        id.set(key, (v = out.pos.length));
        out.pos.push(P2[k]);
        const l = Math.hypot(...N2[k]) || 1;
        out.nor.push(N2[k].map((x) => x / l) as V);
        out.shade.push(S2[k]);
        out.wts.push(W2[k]);
        out.kind.push(tk[i]);
      }
      return v;
    }) as [number, number, number]);
  });
  return out;
}

// ---------------------------------------------------------------- scrittura: 28 byte a vertice
const order = BONES as readonly string[];
const parent: Record<string, string> = { head_end: "Head", headfront: "Head" };
function pack(l: Lod): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32LE(l.pos.length, 0);
  head.writeUInt32LE(l.tri.length * 3, 4);
  const v = Buffer.alloc(l.pos.length * 28);
  l.pos.forEach((p, i) => {
    const o = i * 28;
    p.forEach((x, q) => v.writeFloatLE(x, o + q * 4));
    l.nor[i].forEach((x, q) => v.writeInt8(Math.round(x * 127), o + 12 + q));
    v.writeInt8(l.kind[i], o + 15);
    const w = new Map<number, number>();
    l.wts[i].forEach((x, k) => {
      const b = order.indexOf(parent[names[k]] ?? names[k]);
      w.set(b, (w.get(b) ?? 0) + x);
    });
    const four = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = four.reduce((s, x) => s + x[1], 0) || 1;
    let rest = 255;
    four.forEach(([b, x], q) => {
      const n = q === four.length - 1 ? rest : Math.min(rest, Math.round((x / sum) * 255));
      rest -= n;
      v.writeUInt8(b, o + 16 + q);
      v.writeUInt8(n, o + 20 + q);
    });
    l.shade[i].forEach((x, q) => v.writeUInt8(Math.max(0, Math.min(255, Math.round(x * 128))), o + 24 + q));
  });
  const t = Buffer.alloc(l.tri.length * 6);
  l.tri.forEach((x, i) => x.forEach((k, q) => t.writeUInt16LE(k, i * 6 + q * 2)));
  return Buffer.concat([head, v, t]);
}
const OUT = new URL("../../public/gioco/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const face = (p: V) => p[1] > 1.55 && p[2] < 0.02;
const a = reduce(15000, (p, t) => (face(p) ? 9 : p[1] > 1.5 ? 2 : Math.abs(p[0]) > 0.4 ? 3 : t === 4 ? 1.6 : 1));
writeFileSync(OUT + "persona.bin", pack(a));
const rest = Object.fromEntries(order.map((n) => [n, joints[n].map((v) => +v.toFixed(4))]));
writeFileSync(new URL("../../src/game/tiro/human-rest.json", import.meta.url).pathname, JSON.stringify(rest) + "\n");
console.log("persona", a.pos.length, "vertici", a.tri.length, "triangoli", [0, 1, 2, 3, 4, 5].map((k) => a.kind.filter((x) => x === k).length).join(" "));

// ---- il pubblico: la stessa persona seduta, con pochi triangoli
{
  const m = new Float32Array(BONES.length * 12);
  const sit = { hips: [0, -0.52, 0.02] as V, lean: 6, hands: [{ at: [-0.13, 0.66, -0.36] as V }, { at: [0.13, 0.66, -0.36] as V }] as [HandPose, HandPose], feet: [{ at: [-0.13, 0.13, -0.42] as V }, { at: [0.13, 0.13, -0.42] as V }] as [FootPose, FootPose] };
  pose(rest as unknown as Joints, sit, m);
  const b = reduce(1100, (p) => (p[1] > 1.5 ? 2.2 : 1));
  const arm = b.wts.map((w) => [...w].reduce((s, [k, x]) => s + (/Arm|Hand/.test(names[k]) ? x : 0), 0));
  const skinned = b.pos.map((p, i) => {
    const o: V = [0, 0, 0];
    const n: V = [0, 0, 0];
    let sum = 0;
    b.wts[i].forEach((x, k) => {
      const q = order.indexOf(parent[names[k]] ?? names[k]) * 12;
      sum += x;
      for (let r = 0; r < 3; r++) {
        o[r] += x * (m[q + r * 4] * p[0] + m[q + r * 4 + 1] * p[1] + m[q + r * 4 + 2] * p[2] + m[q + r * 4 + 3]);
        n[r] += x * (m[q + r * 4] * b.nor[i][0] + m[q + r * 4 + 1] * b.nor[i][1] + m[q + r * 4 + 2] * b.nor[i][2]);
      }
    });
    // chi guarda è girato verso il campo (+z)
    return { p: [-o[0] / sum, o[1] / sum, -o[2] / sum] as V, n: [-n[0], n[1], -n[2]] as V };
  });
  const head = Buffer.alloc(8);
  head.writeUInt32LE(b.pos.length, 0);
  head.writeUInt32LE(b.tri.length * 3, 4);
  const v = Buffer.alloc(b.pos.length * 20);
  skinned.forEach(({ p, n }, i) => {
    p.forEach((x, q) => v.writeFloatLE(x, i * 20 + q * 4));
    const l = Math.hypot(...n) || 1;
    n.forEach((x, q) => v.writeInt8(Math.round((x / l) * 127), i * 20 + 12 + q));
    v.writeInt8(b.kind[i], i * 20 + 15);
    v.writeUInt8(Math.round(Math.min(1, arm[i]) * 255), i * 20 + 16);
  });
  const t = Buffer.alloc(b.tri.length * 6);
  b.tri.forEach((x, i) => x.forEach((k, q) => t.writeUInt16LE(k, i * 6 + q * 2)));
  writeFileSync(OUT + "pubblico.bin", Buffer.concat([head, v, t]));
  console.log("pubblico", b.pos.length, "vertici", b.tri.length, "triangoli");
}
