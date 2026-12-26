/**
 * Il tiro senza il disegno: quando si lascia, com'è andata, e dove va il pallone. Funzioni pure, con
 * passo fisso e numeri casuali con seme: stesse mosse, stesso risultato (servirà per le sfide).
 *
 * Il risultato lo decide solo il tempo. La fisica (ferro, tabellone, retina, pavimento) lo mette in scena:
 * si cerca una traiettoria vera che finisca così, provandola prima di lanciare.
 *
 * Misure in metri. Il centro del ferro è sopra l'origine, chi tira sta a z positivo.
 */
import { CONFIG, FAKE, METER, type Distance } from "./config";
import type { V3 } from "@/components/scene/gl";

export const RIM_Y = 3.05;
export const RIM_R = 0.2286;
export const TUBE = 0.011;
export const BALL_R = 0.121;
export const NET_H = 0.45;
export const BOARD = { z: -0.38, thick: 0.05, half: 0.9, y0: 2.88, y1: 3.95 };
/** la palestra: muro dietro al canestro, lati, muro opposto */
export const GYM = { back: -4, side: 9, front: 27, top: 7.6 };
export const DT = 1 / 240;
/** un filo più della gravità vera: il pallone non resta appeso */
const G = 11.2;

export type Grade = "perfetto" | "buono" | "presto" | "tardi";
export type Contact = "ferro" | "tabellone" | "pavimento" | "muro" | "dentro" | "fuori-retina";
export interface Hit {
  what: Contact;
  /** velocità dell'urto, m/s */
  speed: number;
}
export interface Ball {
  p: V3;
  v: V3;
  /** velocità di rotazione, radianti al secondo */
  w: V3;
  t: number;
  /** è passato dal ferro dall'alto */
  made: boolean;
  inNet: boolean;
}

/** Generatore con seme (mulberry32). */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** millisecondi interi: il database (tiro_giudizio) conta così, e sul filo devono dire la stessa cosa */
const ms = (s: number) => Math.round(s * 1000);

/** Com'è andata, dai secondi tenuti premuti. null = finta. shift = di quanto è spostato il momento giusto (vento). */
export function judge(held: number, d: Distance, shift = 0): { grade: Grade; error: number } | null {
  if (held < FAKE) return null;
  const error = ms(Math.min(held, d.tempo * METER)) - ms(d.tempo + shift);
  const off = Math.abs(error);
  return { grade: off <= ms(d.perfetto) ? "perfetto" : off <= ms(d.buono) ? "buono" : error < 0 ? "presto" : "tardi", error: error / 1000 };
}

/** Rimbalzo contro una superficie ferma: n è la direzione che allontana il pallone. */
function bounce(b: Ball, n: V3, keep: number, grip: number): number {
  const vn = b.v[0] * n[0] + b.v[1] * n[1] + b.v[2] * n[2];
  if (vn >= 0) return 0;
  for (let k = 0; k < 3; k++) b.v[k] = (b.v[k] - vn * n[k]) * grip - vn * keep * n[k];
  // il pallone comincia a rotolare nel verso in cui striscia
  const s = 0.6 / BALL_R;
  b.w = [
    b.w[0] * 0.4 + (n[1] * b.v[2] - n[2] * b.v[1]) * s,
    b.w[1] * 0.4 + (n[2] * b.v[0] - n[0] * b.v[2]) * s,
    b.w[2] * 0.4 + (n[0] * b.v[1] - n[1] * b.v[0]) * s,
  ];
  return -vn;
}

export function step(b: Ball, hits: Hit[]) {
  b.t += DT;
  const before = b.p[1];
  b.v[1] -= G * DT;
  for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * DT;
  const x = b.p[0];
  const y = b.p[1];
  const z = b.p[2];
  const flat = Math.sqrt(x * x + z * z);

  // ferro: il punto più vicino di un cerchio
  if (!b.inNet && Math.abs(y - RIM_Y) < 0.2 && flat > 1e-4 && flat < 0.5) {
    const q: V3 = [(x / flat) * RIM_R, RIM_Y, (z / flat) * RIM_R];
    const d: V3 = [x - q[0], y - q[1], z - q[2]];
    const l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
    if (l < BALL_R + TUBE && l > 1e-6) {
      const n: V3 = [d[0] / l, d[1] / l, d[2] / l];
      for (let k = 0; k < 3; k++) b.p[k] = q[k] + n[k] * (BALL_R + TUBE);
      const speed = bounce(b, n, 0.56, 0.985);
      if (speed > 0.25) hits.push({ what: "ferro", speed });
    }
  }
  // tabellone: una scatola sottile (i conti si fanno solo quando il pallone è lì vicino)
  if (Math.abs(b.p[2] - BOARD.z) < 0.25 && b.p[1] > BOARD.y0 - 0.2 && b.p[1] < BOARD.y1 + 0.2 && Math.abs(b.p[0]) < BOARD.half + 0.2) {
    const q: V3 = [
      Math.max(-BOARD.half, Math.min(BOARD.half, b.p[0])),
      Math.max(BOARD.y0, Math.min(BOARD.y1, b.p[1])),
      Math.max(BOARD.z - BOARD.thick, Math.min(BOARD.z, b.p[2])),
    ];
    const d: V3 = [b.p[0] - q[0], b.p[1] - q[1], b.p[2] - q[2]];
    const l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
    if (l < BALL_R && l > 1e-6) {
      const n: V3 = [d[0] / l, d[1] / l, d[2] / l];
      for (let k = 0; k < 3; k++) b.p[k] = q[k] + n[k] * BALL_R;
      const speed = bounce(b, n, 0.66, 0.98);
      if (speed > 0.25) hits.push({ what: "tabellone", speed });
    }
  }
  // dentro: il centro del pallone scende sotto il ferro, passando dal buco
  if (!b.inNet && !b.made && before >= RIM_Y - 0.06 && b.p[1] < RIM_Y - 0.06 && flat < RIM_R - 0.05) {
    b.made = b.inNet = true;
    hits.push({ what: "dentro", speed: -b.v[1] });
  }
  if (b.inNet) {
    // la retina lo frena e lo porta al centro
    const down = (RIM_Y - b.p[1]) / NET_H;
    if (down > 1.1) {
      b.inNet = false;
      hits.push({ what: "fuori-retina", speed: -b.v[1] });
    } else {
      const slow = 1 - 5.2 * DT;
      b.v[0] = b.v[0] * (1 - 9 * DT) - b.p[0] * 60 * DT;
      b.v[2] = b.v[2] * (1 - 9 * DT) - b.p[2] * 60 * DT;
      if (b.v[1] < -1.6) b.v[1] *= slow;
      const room = Math.max(0.02, 0.105 * (1 - down));
      const off = Math.sqrt(b.p[0] * b.p[0] + b.p[2] * b.p[2]);
      if (off > room) {
        b.p[0] *= room / off;
        b.p[2] *= room / off;
      }
    }
  }
  if (b.p[1] < BALL_R) {
    b.p[1] = BALL_R;
    const speed = bounce(b, [0, 1, 0], b.v[1] < -0.5 ? 0.7 : 0, 0.985);
    if (speed > 0.5) hits.push({ what: "pavimento", speed });
  }
  if (b.p[2] < GYM.back + 0.1 + BALL_R) wall(b, hits, 2, GYM.back + 0.1, 1);
  else if (b.p[2] > GYM.front - BALL_R) wall(b, hits, 2, GYM.front, -1);
  if (b.p[0] < BALL_R - GYM.side) wall(b, hits, 0, -GYM.side, 1);
  else if (b.p[0] > GYM.side - BALL_R) wall(b, hits, 0, GYM.side, -1);
}
function wall(b: Ball, hits: Hit[], axis: 0 | 2, at: number, way: 1 | -1) {
  b.p[axis] = at + way * BALL_R;
  const speed = bounce(b, axis === 0 ? [way, 0, 0] : [0, 0, way], 0.6, 0.97);
  if (speed > 0.5) hits.push({ what: "muro", speed });
}

/** Lancio che passa per un punto all'altezza del ferro: un arco alto, come in un tiro vero. */
function launch(from: V3, to: V3, loft: number): V3 {
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  const d = Math.max(0.05, Math.sqrt(dx * dx + dz * dz));
  const h = to[1] - from[1];
  // l'angolo che chiede meno forza, più qualche grado
  const least = Math.PI / 4 + Math.atan2(h, d) / 2;
  const a = Math.min(1.36, least + loft);
  const speed = Math.sqrt((G * d * d) / (2 * Math.cos(a) ** 2 * Math.max(0.02, d * Math.tan(a) - h)));
  return [(dx / d) * speed * Math.cos(a), speed * Math.sin(a), (dz / d) * speed * Math.cos(a)];
}

export interface Plan {
  ball: Ball;
  made: boolean;
  /** secondi dal lancio: quando arriva al canestro (o gli passa vicino) e quando entra */
  arrives: number;
  drops: number | null;
  clean: boolean;
  /** ha toccato il tabellone */
  board: boolean;
}

export const copy = (b: Ball): Ball => ({ ...b, p: [...b.p], v: [...b.v], w: [...b.w] });

/** Prova un lancio fino in fondo. */
function rehearse(start: Ball): Omit<Plan, "ball"> {
  const b = copy(start);
  const hits: Hit[] = [];
  let arrives = 0;
  let drops: number | null = null;
  let touches = 0;
  let board = false;
  while (b.t < 5) {
    hits.length = 0;
    step(b, hits);
    for (const h of hits) {
      if (h.what === "ferro" || h.what === "tabellone") {
        touches++;
        if (h.what === "tabellone") board = true;
        arrives ||= b.t;
      }
      if (h.what === "dentro") {
        drops = b.t;
        arrives ||= b.t;
      }
    }
    if (!arrives && b.v[1] < 0 && b.p[1] < RIM_Y) arrives = b.t;
    if (drops !== null || (b.v[1] < 0 && b.p[1] < RIM_Y - 0.6)) break;
  }
  return { made: drops !== null, arrives, drops, clean: touches === 0, board };
}

/**
 * Il tiro che corrisponde al giudizio. Presto = corto (ferro davanti), tardi = lungo (ferro dietro o
 * tabellone); più si sbaglia, più si va lontano dal centro.
 */
export function plan(from: V3, grade: Grade, error: number, d: Distance, rand: () => number): Plan {
  const flat = Math.sqrt(from[0] * from[0] + from[2] * from[2]) || 1;
  const fwd = [-from[0] / flat, -from[2] / flat];
  const way = error < 0 ? -1 : 1;
  const goal = grade === "perfetto" || grade === "buono";
  /** 0 = appena fuori dalla zona, 1 = sbagliato di molto */
  const bad = goal ? 0 : Math.min(1, (Math.abs(error) - d.buono) / 0.22);
  const near = grade === "buono" ? (Math.abs(error) - d.perfetto) / (d.buono - d.perfetto) : 0;
  // quattro "buoni" su cinque toccano qualcosa, i più precisi fanno solo retina
  const touch = grade === "buono" && rand() < 0.35 + near * 0.6;
  let spare: Plan | null = null;
  for (let i = 0; i < 90; i++) {
    // il tiro parte adesso: se una traiettoria giusta c'è già, non si cerca oltre
    if (spare && i > 14) break;
    let along = (rand() - 0.5) * 0.03;
    let side = (rand() - 0.5) * 0.03;
    if (grade === "buono") {
      along = way * (0.05 + rand() * 0.24);
      side = (rand() - 0.5) * 0.24;
    } else if (!goal) {
      along = way * (0.19 + bad * (way < 0 ? 0.62 : 0.42) + rand() * 0.13);
      side = (rand() - 0.5) * (0.2 + bad * 0.3);
    }
    const to: V3 = [fwd[0] * along - fwd[1] * side, RIM_Y, fwd[1] * along + fwd[0] * side];
    const v = launch(from, to, 0.13 + rand() * 0.03);
    // effetto all'indietro, attorno all'asse di traverso al tiro
    const spin = 9 + rand() * 3;
    const ball: Ball = { p: [...from], v, w: [-fwd[1] * spin, 0, fwd[0] * spin], t: 0, made: false, inNet: false };
    const r = rehearse(ball);
    const p = { ball, ...r };
    if (r.made !== goal) continue;
    // non deve ballare sul ferro per sempre
    if (r.drops !== null && r.drops - r.arrives > 1.3) continue;
    if (grade === "perfetto" ? r.clean : grade === "buono" ? r.clean !== touch : bad > 0.4 || !r.clean) return p;
    spare ??= p;
  }
  if (spare) return spare;
  const v = launch(from, [fwd[0] * (goal ? 0 : way * 0.8), RIM_Y, fwd[1] * (goal ? 0 : way * 0.8)], 0.14);
  const ball: Ball = { p: [...from], v, w: [0, 0, 0], t: 0, made: false, inNet: false };
  return { ball, ...rehearse(ball) };
}

/** Dove sta chi tira. */
export function spot(d: Distance, angle: number): V3 {
  const a = (angle * Math.PI) / 180;
  return [Math.sin(a) * d.metri, 0, Math.cos(a) * d.metri];
}

// ---------------------------------------------------------------- il tiro con il dito: forza e direzione
export type Zone = "verde" | "viola" | "corto" | "lungo";
export interface Swipe {
  /** quanto è salito il dito, 0…1 della barra */
  force: number;
  /** gradi rispetto alla direzione del canestro: + a destra */
  angle: number;
}
export interface Aim extends Plan {
  zone: Zone;
  /** forza nel verde e direzione giusta */
  perfect: boolean;
  /** è entrato di tabellone */
  bank: boolean;
}
const G2 = CONFIG.gesto;
export const zoneOf = (force: number, d: Distance, wide = 1): Zone => {
  const e = force - d.forza;
  if (Math.abs(e) <= G2.verde * wide) return "verde";
  if (Math.abs(e - G2.viola.sopra) <= G2.viola.mezza * wide) return "viola";
  return e < 0 ? "corto" : "lungo";
};

/**
 * Dove va il pallone. Forza = quanto è lungo il tiro, direzione = quanto è storto: poi decide la fisica,
 * quindi un tiro con la forza perfetta ma storto prende il ferro ed esce. Solo due aiuti: nel verde e dritto
 * è sempre retina, nel viola e dritto il tabellone lo butta dentro. wide allarga le zone (miglioramenti).
 */
export function aim(from: V3, d: Distance, s: Swipe, wide: number, rand: () => number): Aim {
  const flat = Math.sqrt(from[0] * from[0] + from[2] * from[2]) || 1;
  const fwd = [-from[0] / flat, -from[2] / flat];
  const zone = zoneOf(s.force, d, wide);
  const straight = Math.abs(s.angle) <= G2.gradi * wide;
  const e = s.force - d.forza;
  const deg = Math.abs(s.angle) / wide;
  const side = Math.sign(s.angle) * (deg <= G2.gradi ? (deg / G2.gradi) * 0.045 : 0.045 + (deg - G2.gradi) * G2.metriPerGrado);
  const over = Math.max(0, Math.abs(e) / wide - G2.verde);
  const along = Math.sign(e) * (over ? 0.05 + over * G2.metriPerForza : (Math.abs(e) / G2.verde) * 0.03);
  // lo storto si misura guardando il canestro: destra di chi tira = (−fz, fx)
  const throwAt = (a: number, b: number, loft: number): Ball => {
    const spin = 9 + rand() * 3;
    return { p: [...from], v: launch(from, [fwd[0] * a - fwd[1] * b, RIM_Y, fwd[1] * a + fwd[0] * b], loft), w: [-fwd[1] * spin, 0, fwd[0] * spin], t: 0, made: false, inNet: false };
  };
  if (zone === "viola" && deg <= G2.gradi * 1.5) {
    // di sponda: si mira il punto del tabellone da cui il rimbalzo torna al ferro (di lato, più in là)
    const x0 = Math.max(-0.78, Math.min(0.78, (from[0] / Math.max(0.6, from[2])) * 0.4));
    for (let i = 0; i < 90; i++) {
      const to: V3 = [x0 * (0.8 + rand() * 0.45) + side * 0.4 + (rand() - 0.5) * 0.12, RIM_Y + 0.14 + rand() * (0.42 + Math.abs(x0) * 0.4), BOARD.z + BALL_R];
      const spin = 7 + rand() * 3;
      const ball: Ball = { p: [...from], v: launch(from, to, 0.02 + rand() * 0.16), w: [-fwd[1] * spin, 0, fwd[0] * spin], t: 0, made: false, inNet: false };
      const r = rehearse(ball);
      if (r.made && r.board && r.drops! - r.arrives < 0.8) return { ball, ...r, zone, perfect: false, bank: true };
    }
  }
  const perfect = zone === "verde" && straight;
  let ball = perfect ? throwAt(along * 0.5, side * 0.4, 0.14) : throwAt(along + (rand() - 0.5) * 0.02, side + (rand() - 0.5) * 0.02, 0.13 + rand() * 0.03);
  let r = rehearse(ball);
  // barra piena a caso: il tabellone non regala canestri a chi tira troppo forte
  for (let i = 0; i < 12 && r.made && e > G2.viola.sopra + G2.viola.mezza * wide; i++) {
    ball = throwAt(along + 0.1 + rand() * 0.5, side + (rand() - 0.5) * 0.3, 0.13 + rand() * 0.1);
    r = rehearse(ball);
  }
  return { ball, ...r, zone, perfect: perfect && r.made, bank: r.made && r.board };
}
