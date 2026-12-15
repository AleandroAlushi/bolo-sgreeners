/**
 * Lo scheletro del giocatore visto di lato: anche, ginocchia, piedi, spalle, gomiti, mani e testa.
 * La posa si calcola solo dallo stato del giocatore (posizione, velocità, animazione), così è uguale
 * su tutti e due i dispositivi nella sfida online. Gomiti e ginocchia li trova la "cinematica
 * inversa": data la mano (o il piede) dove deve arrivare, si piega il braccio (o la gamba).
 */
import { FLOOR, FOREARM, HIP_H, SHIN, THIGH, TORSO_H, UPPER_ARM } from "./config";

export interface V {
  x: number;
  y: number;
}

export type Anim = "idle" | "run" | "air" | "shoot" | "layup" | "dunk" | "steal" | "block" | "stun" | "fall" | "celebrate" | "cross" | "bow";

export interface PoseInput {
  x: number;
  y: number;
  dir: 1 | -1;
  vx: number;
  vy: number;
  grounded: boolean;
  anim: Anim;
  animT: number;
  /** fase della corsa (radianti), avanza con la strada fatta */
  runPhase: number;
  /** schiacciamento dopo l'atterraggio, 0…1 */
  crouch: number;
  headR: number;
  /** pallone tenuto da questo giocatore: le mani ci vanno sopra */
  ball: V | null;
  /** il pallone è in palleggio (una mano sola, sopra) */
  dribbling: boolean;
  /** tempo per i piccoli movimenti da fermo (respiro) */
  clock: number;
}

export interface Limb {
  root: V;
  mid: V;
  end: V;
}

export interface Pose {
  hip: V;
  neck: V;
  head: V;
  headAngle: number;
  lean: number;
  frontArm: Limb;
  backArm: Limb;
  frontLeg: Limb;
  backLeg: Limb;
  frontFootAngle: number;
  backFootAngle: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * Cinematica inversa a due segmenti: dal punto `root` al punto `target`, con lunghezze l1 e l2.
 * Delle due soluzioni sceglie quella con il giunto più "in avanti" (bend = +1, ginocchia) o più
 * "in basso e indietro" (bend = −1, gomiti), nello spazio locale (x avanti, y in giù).
 */
export function ik(root: V, target: V, l1: number, l2: number, bend: 1 | -1): { mid: V; end: V } {
  let dx = target.x - root.x;
  let dy = target.y - root.y;
  let d = Math.hypot(dx, dy);
  const max = l1 + l2 - 0.01;
  if (d > max) {
    dx *= max / d;
    dy *= max / d;
    d = max;
  }
  if (d < 1e-4) return { mid: { x: root.x, y: root.y + l1 }, end: { ...root } };
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const base = Math.atan2(dy, dx);
  const c1 = { x: root.x + Math.cos(base + a) * l1, y: root.y + Math.sin(base + a) * l1 };
  const c2 = { x: root.x + Math.cos(base - a) * l1, y: root.y + Math.sin(base - a) * l1 };
  // ginocchio avanti (x più grande); gomito in basso e indietro
  const mid = bend === 1 ? (c1.x > c2.x ? c1 : c2) : c1.y - c1.x * 0.3 > c2.y - c2.x * 0.3 ? c1 : c2;
  return { mid, end: { x: root.x + dx, y: root.y + dy } };
}

const add = (a: V, x: number, y: number): V => ({ x: a.x + x, y: a.y + y });

/** posa in coordinate locali (x avanti, y in giù, origine tra i piedi a terra) */
function localPose(p: PoseInput): Pose {
  const t = p.animT;
  const speed = Math.abs(p.vx);
  const running = p.grounded && speed > 40 && p.anim !== "stun" && p.anim !== "fall";
  const airborne = !p.grounded;
  const ph = p.runPhase;
  // le direzioni "avanti" sono già locali: il pallone e la velocità vanno riportati nel verso del giocatore
  const vxl = p.vx * p.dir;

  // --- bacino e busto ---
  let lean = 0;
  if (running) lean = clamp(vxl / 2400, -0.12, 0.22);
  if (airborne) lean = clamp(vxl / 3000, -0.15, 0.15);
  if (p.anim === "shoot") lean = -0.05;
  if (p.anim === "steal") lean = 0.3 * Math.sin(Math.min(1, t / 0.25) * Math.PI);
  if (p.anim === "bow") lean = 0.9;
  if (p.anim === "fall") lean = -0.5;
  if (p.anim === "dunk") lean = 0.12;
  if (p.dribbling && p.grounded) lean += 0.08;
  const bob = running ? Math.abs(Math.sin(ph)) * 4 : p.anim === "idle" ? Math.sin(p.clock * 3.2) * 1.2 : 0;
  const crouch = p.crouch * 14 + (p.dribbling && p.grounded ? 5 : 0) + (p.anim === "block" && p.grounded ? -2 : 0);
  const hip: V = { x: 0, y: -(HIP_H - crouch - bob) };
  const neck: V = { x: hip.x + Math.sin(lean) * TORSO_H, y: hip.y - Math.cos(lean) * TORSO_H };
  const headAngle = lean * 0.4 + (p.anim === "fall" ? -0.4 : p.anim === "stun" ? Math.sin(p.clock * 9) * 0.15 : 0) + (p.anim === "bow" ? 0.5 : 0);
  const head: V = { x: neck.x + Math.sin(headAngle) * p.headR * 0.95, y: neck.y - Math.cos(headAngle) * p.headR * 0.95 };

  // --- gambe ---
  let ff: V; // piede avanti
  let bf: V; // piede dietro
  let ffa = 0;
  let bfa = 0;
  if (airborne) {
    const rising = p.vy < -150;
    if (p.anim === "dunk") {
      ff = add(hip, 6, 40);
      bf = add(hip, -22, 52);
    } else if (rising) {
      ff = add(hip, 16, 44);
      bf = add(hip, -10, 58);
      ffa = 0.35;
      bfa = -0.4;
    } else {
      ff = add(hip, 10, 60);
      bf = add(hip, -12, 62);
      bfa = -0.2;
    }
  } else if (running) {
    const stride = clamp(speed / 16, 12, 30);
    const lift = clamp(speed / 30, 6, 18);
    ff = { x: Math.sin(ph) * stride, y: -Math.max(0, Math.cos(ph)) * lift };
    bf = { x: Math.sin(ph + Math.PI) * stride, y: -Math.max(0, Math.cos(ph + Math.PI)) * lift };
    ffa = Math.cos(ph) > 0 ? -Math.sin(ph) * 0.4 : 0;
    bfa = Math.cos(ph + Math.PI) > 0 ? -Math.sin(ph + Math.PI) * 0.4 : 0;
  } else if (p.anim === "fall") {
    ff = { x: 26, y: -8 };
    bf = { x: 8, y: 0 };
  } else {
    // in piedi: gambe un po' larghe, più basse in difesa e in palleggio
    const wide = p.dribbling ? 15 : 11;
    ff = { x: wide, y: 0 };
    bf = { x: -wide + 2, y: 0 };
  }
  const fl = ik(add(hip, 3, 0), ff, THIGH, SHIN, 1);
  const bl = ik(add(hip, -3, 0), bf, THIGH, SHIN, 1);

  // --- braccia ---
  const fs = add(neck, 4, 9); // spalla avanti
  const bs = add(neck, -4, 9); // spalla dietro
  let fh: V; // mano avanti
  let bh: V; // mano dietro
  const ball = p.ball ? { x: (p.ball.x - p.x) * p.dir, y: p.ball.y - p.y } : null;
  if (ball && p.dribbling) {
    // la mano accompagna il pallone quando sale, lo aspetta in alto quando scende
    const top = hip.y + 6;
    fh = { x: ball.x - 4, y: Math.min(top, ball.y - 22) };
    bh = add(bs, 22, 30); // braccio dietro aperto, a proteggere il pallone
  } else if (ball) {
    // pallone in mano con due mani (sopra la testa, in schiacciata, in arrivo al tiro)
    fh = { x: ball.x + 4, y: ball.y + 14 };
    bh = { x: ball.x - 12, y: ball.y + 12 };
    if (p.anim === "dunk") {
      fh = { x: ball.x - 4, y: ball.y + 6 };
      bh = add(bs, -18, 26);
    }
  } else if (p.anim === "shoot" || p.anim === "layup") {
    // accompagnamento del tiro: braccia distese verso il canestro
    const k = clamp(t / 0.2, 0, 1);
    fh = add(fs, 10 + 18 * k, -48 - 6 * k);
    bh = add(bs, 6 + 12 * k, -44);
  } else if (p.anim === "block" || (airborne && p.anim === "air")) {
    // in aria senza palla: braccia su, a stoppare
    const wave = Math.sin(p.clock * 14) * 3;
    fh = add(fs, 10, -54 + wave);
    bh = add(bs, 2, -52 - wave);
  } else if (p.anim === "steal") {
    // la mano va avanti e in basso a toccare il pallone
    const k = Math.sin(clamp(t / 0.25, 0, 1) * Math.PI);
    fh = add(fs, 22 + 36 * k, 24 - 6 * k);
    bh = add(bs, -10, 40);
  } else if (p.anim === "celebrate") {
    const w = Math.sin(p.clock * 10) * 8;
    fh = add(fs, 16 + w, -50);
    bh = add(bs, -8 - w, -50);
  } else if (p.anim === "stun" || p.anim === "fall") {
    const w = Math.sin(p.clock * 11) * 10;
    fh = add(fs, 30, -10 + w);
    bh = add(bs, -30, -14 - w);
  } else if (p.anim === "bow") {
    fh = add(fs, 6, 48);
    bh = add(bs, -4, 48);
  } else if (running) {
    // braccia che oscillano al contrario delle gambe
    fh = add(fs, Math.sin(ph + Math.PI) * 22 + 6, 40 - Math.abs(Math.cos(ph)) * 8);
    bh = add(bs, Math.sin(ph) * 22 - 2, 40 - Math.abs(Math.sin(ph)) * 8);
  } else {
    // in guardia: mani avanti, pronte
    const br = Math.sin(p.clock * 3.2) * 1.5;
    fh = add(fs, 26, 26 + br);
    bh = add(bs, 18, 32 + br);
  }
  const fa = ik(fs, fh, UPPER_ARM, FOREARM, -1);
  const ba = ik(bs, bh, UPPER_ARM, FOREARM, -1);

  return {
    hip,
    neck,
    head,
    headAngle,
    lean,
    frontArm: { root: fs, mid: fa.mid, end: fa.end },
    backArm: { root: bs, mid: ba.mid, end: ba.end },
    frontLeg: { root: add(hip, 3, 0), mid: fl.mid, end: fl.end },
    backLeg: { root: add(hip, -3, 0), mid: bl.mid, end: bl.end },
    frontFootAngle: ffa,
    backFootAngle: bfa,
  };
}

/** posa nel campo: si specchia nel verso del giocatore e si sposta sui suoi piedi */
export function computePose(p: PoseInput): Pose {
  const l = localPose(p);
  const w = (v: V): V => ({ x: p.x + v.x * p.dir, y: p.y + v.y });
  const limb = (k: Limb): Limb => ({ root: w(k.root), mid: w(k.mid), end: w(k.end) });
  return {
    hip: w(l.hip),
    neck: w(l.neck),
    head: w(l.head),
    headAngle: l.headAngle * p.dir,
    lean: l.lean * p.dir,
    frontArm: limb(l.frontArm),
    backArm: limb(l.backArm),
    frontLeg: limb(l.frontLeg),
    backLeg: limb(l.backLeg),
    frontFootAngle: l.frontFootAngle * p.dir,
    backFootAngle: l.backFootAngle * p.dir,
  };
}

/** altezza della testa da terra, utile per sapere fin dove arriva un giocatore */
export const standingHeadY = (headR: number) => FLOOR - HIP_H - TORSO_H - headR * 0.95;
