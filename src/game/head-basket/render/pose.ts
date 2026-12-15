/**
 * Lo scheletro del giocatore, visto di lato e rivolto verso destra (per la sinistra si specchia):
 * bacino, collo, spalle, gomiti, mani, ginocchia, piedi. La posa si calcola solo dallo stato del
 * giocatore (animazione, velocità, palla), così è uguale a ogni disegno. Gomiti e ginocchia li
 * trova la "cinematica inversa": data la mano (o il piede) dove deve arrivare, piega il braccio.
 * Coordinate locali: origine tra i piedi a terra, x in avanti, y verso il basso.
 */
import type { Anim } from "../sim/match";

export interface V {
  x: number;
  y: number;
}
export interface Limb {
  root: V;
  mid: V;
  end: V;
}
export type Hand = "aperta" | "coppa" | "pugno";

export interface Pose {
  hip: V;
  neck: V;
  /** inclinazione del busto (radianti, + in avanti) */
  lean: number;
  headTilt: number;
  frontArm: Limb;
  backArm: Limb;
  frontLeg: Limb;
  backLeg: Limb;
  frontFoot: number;
  backFoot: number;
  frontHand: Hand;
  backHand: Hand;
  /** schiacciamento e allungamento (squash & stretch) */
  squash: number;
}

/** misure del corpo (in unità di gioco): corpo piccolo, testa grande */
export const BODY = { hip: 46, torso: 46, thigh: 25, shin: 25, upperArm: 26, forearm: 34, head: 86 };

/**
 * Punti del busto disegnato (di tre quarti, rivolto a destra), dal collo: x di lato (+ avanti),
 * y lungo il busto verso il basso. Misurati sul disegno di Gemini: la spalla vicina a chi guarda è
 * dietro (x negativo) e si vede grande; quella lontana è avanti, mezza nascosta.
 */
export const TORSO_POINTS = {
  nearShoulder: { x: -15, y: 12 },
  farShoulder: { x: 13, y: 10 },
  nearHip: { x: -9, y: 44 },
  farHip: { x: 6, y: 44 },
  hipCenter: { x: 0, y: 46 },
};

export interface PoseInput {
  anim: Anim;
  animT: number;
  vx: number;
  vy: number;
  grounded: boolean;
  /** tempo che scorre (respiro, palleggio, corsa) */
  t: number;
  /** palla in mano, in coordinate locali (x avanti) */
  ball: V | null;
  /** il giocatore palleggia */
  dribbling: boolean;
  /** quanto è appena atterrato (0…1) per lo schiacciamento */
  land: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const add = (a: V, x: number, y: number): V => ({ x: a.x + x, y: a.y + y });

/** cinematica inversa a due segmenti; bend +1: giunto in avanti (ginocchio), −1: in basso e indietro (gomito) */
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
  if (d < 1e-3) return { mid: { x: root.x, y: root.y + l1 }, end: { ...root } };
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const base = Math.atan2(dy, dx);
  const c1 = { x: root.x + Math.cos(base + a) * l1, y: root.y + Math.sin(base + a) * l1 };
  const c2 = { x: root.x + Math.cos(base - a) * l1, y: root.y + Math.sin(base - a) * l1 };
  const mid = bend === 1 ? (c1.x > c2.x ? c1 : c2) : c1.y - c1.x * 0.35 > c2.y - c2.x * 0.35 ? c1 : c2;
  return { mid, end: { x: root.x + dx, y: root.y + dy } };
}

export function computePose(p: PoseInput): Pose {
  const B = BODY;
  const t = p.animT;
  const speed = Math.abs(p.vx);
  const airborne = !p.grounded;
  const running = p.grounded && speed > 40 && p.anim !== "stun";
  // fase della corsa: più veloce si corre, più svelti i passi
  const ph = p.t * (6 + speed / 45);

  // --- busto ---
  let lean = 0;
  if (running) lean = clamp(p.vx / 2600, -0.1, 0.22);
  if (p.anim === "dash") lean = 0.38;
  if (airborne) lean = clamp(p.vx / 3400, -0.12, 0.14);
  if (p.anim === "shoot") lean = -0.08;
  if (p.anim === "steal") lean = 0.35 * Math.sin(clamp(t / 0.25, 0, 1) * Math.PI);
  if (p.anim === "dunk") lean = 0.2;
  if (p.anim === "stun") lean = -0.15 + Math.sin(p.t * 9) * 0.06;
  if (p.dribbling) lean += 0.1;
  const bob = running ? Math.abs(Math.sin(ph)) * 4 : p.anim === "idle" ? Math.sin(p.t * 3) * 1.4 : 0;
  const crouch = p.land * 12 + (p.dribbling ? 6 : 0) + (p.anim === "idle" ? 3 : 0);
  const hip: V = { x: 0, y: -(B.hip - crouch - bob) };
  const neck: V = { x: hip.x + Math.sin(lean) * B.torso, y: hip.y - Math.cos(lean) * B.torso };
  const headTilt = lean * 0.5 + (p.anim === "stun" ? Math.sin(p.t * 10) * 0.18 : 0) + (p.anim === "celebrate" ? Math.sin(p.t * 8) * 0.12 : 0);

  // --- gambe ---
  let ff: V;
  let bf: V;
  let ffa = 0;
  let bfa = 0;
  if (p.anim === "dunk") {
    ff = add(hip, 10, 34);
    bf = add(hip, -18, 46);
    bfa = -0.5;
  } else if (airborne) {
    if (p.vy < -150) {
      // in salita: ginocchia su
      ff = add(hip, 14, 36);
      bf = add(hip, -8, 48);
      ffa = 0.35;
      bfa = -0.45;
    } else {
      ff = add(hip, 8, 50);
      bf = add(hip, -10, 52);
      bfa = -0.25;
    }
  } else if (p.anim === "dash") {
    // scatto: falcata lunga e bassa
    ff = { x: 26 + Math.sin(ph * 1.4) * 6, y: -4 };
    bf = { x: -28, y: -10 };
    bfa = -0.6;
  } else if (running) {
    const stride = clamp(speed / 22, 10, 26);
    const lift = clamp(speed / 34, 5, 16);
    ff = { x: Math.sin(ph) * stride, y: -Math.max(0, Math.cos(ph)) * lift };
    bf = { x: Math.sin(ph + Math.PI) * stride, y: -Math.max(0, Math.cos(ph + Math.PI)) * lift };
    ffa = Math.cos(ph) > 0 ? -Math.sin(ph) * 0.4 : 0;
    bfa = Math.cos(ph + Math.PI) > 0 ? -Math.sin(ph + Math.PI) * 0.4 : 0;
  } else if (p.anim === "stun") {
    ff = { x: 14 + Math.sin(p.t * 9) * 4, y: 0 };
    bf = { x: -10, y: 0 };
  } else {
    const wide = p.dribbling ? 14 : 10;
    ff = { x: wide, y: 0 };
    bf = { x: -wide + 2, y: 0 };
  }
  // punti del busto, che si inclina con il corpo
  const onTorso = (q: V): V => ({ x: neck.x + q.x * Math.cos(lean) - q.y * Math.sin(lean), y: neck.y + q.x * Math.sin(lean) + q.y * Math.cos(lean) });
  const farHip = onTorso(TORSO_POINTS.farHip);
  const nearHip = onTorso(TORSO_POINTS.nearHip);
  const fl = ik(farHip, add(ff, 6, 0), B.thigh, B.shin, 1);
  const bl = ik(nearHip, add(bf, -6, 0), B.thigh, B.shin, 1);

  // --- braccia: quello che lavora (palleggio, tiro) parte dalla spalla avanti, l'altro da quella dietro ---
  const fs = onTorso(TORSO_POINTS.farShoulder);
  const bs = onTorso(TORSO_POINTS.nearShoulder);
  let fh: V;
  let bh: V;
  let frontHand: Hand = "aperta";
  let backHand: Hand = "aperta";
  const ball = p.ball;
  if (ball && p.dribbling) {
    // la mano accompagna la palla quando sale, la aspetta in alto quando scende
    fh = { x: ball.x - 2, y: Math.min(hip.y + 4, ball.y - 20) };
    bh = add(bs, 18, 26);
    frontHand = "coppa";
  } else if (ball) {
    // due mani sulla palla (in aria, al tiro, in schiacciata)
    fh = { x: ball.x + 2, y: ball.y + 12 };
    bh = { x: ball.x - 12, y: ball.y + 8 };
    frontHand = backHand = "coppa";
  } else if (p.anim === "shoot") {
    // accompagnamento del tiro: braccia distese verso il ferro, di fianco alla testa
    const k = clamp(t / 0.15, 0, 1);
    fh = add(fs, 22 + 12 * k, -50 - 4 * k);
    bh = add(bs, -18, -50);
  } else if (p.anim === "block" || (airborne && p.anim !== "dunk")) {
    // braccia su ai lati della testa (a stoppare)
    const wave = Math.sin(p.t * 16) * 3;
    fh = add(fs, 20, -56 + wave);
    bh = add(bs, -24, -52 - wave);
  } else if (p.anim === "dunk") {
    fh = add(fs, 30, -40);
    bh = add(bs, -26, 10);
    frontHand = "pugno";
  } else if (p.anim === "steal") {
    const k = Math.sin(clamp(t / 0.25, 0, 1) * Math.PI);
    fh = add(fs, 26 + 30 * k, 22 - 4 * k);
    bh = add(bs, -12, 34);
  } else if (p.anim === "celebrate") {
    const w = Math.sin(p.t * 10) * 8;
    fh = add(fs, 24 + w, -54);
    bh = add(bs, -26 - w, -52);
    frontHand = backHand = "pugno";
  } else if (p.anim === "stun") {
    const w = Math.sin(p.t * 11) * 10;
    fh = add(fs, 30, -6 + w);
    bh = add(bs, -30, -10 - w);
  } else if (p.anim === "dash") {
    fh = add(fs, -30, 30);
    bh = add(bs, -34, 24);
    frontHand = backHand = "pugno";
  } else if (running) {
    // braccia che oscillano al contrario delle gambe
    fh = add(fs, Math.sin(ph + Math.PI) * 22 + 6, 34 - Math.abs(Math.cos(ph)) * 8);
    bh = add(bs, Math.sin(ph) * 22 - 2, 34 - Math.abs(Math.sin(ph)) * 8);
    frontHand = backHand = "pugno";
  } else {
    // in guardia: mani avanti, pronte
    const br = Math.sin(p.t * 3) * 1.5;
    fh = add(fs, 26, 24 + br);
    bh = add(bs, 18, 28 + br);
  }
  const fa = ik(fs, fh, B.upperArm, B.forearm, -1);
  const ba = ik(bs, bh, B.upperArm, B.forearm, -1);

  // squash & stretch: allungato in salita, schiacciato all'atterraggio
  const squash = airborne ? clamp(-p.vy / 5000, -0.06, 0.1) : -p.land * 0.12;

  return {
    hip,
    neck,
    lean,
    headTilt,
    frontArm: { root: fs, mid: fa.mid, end: fa.end },
    backArm: { root: bs, mid: ba.mid, end: ba.end },
    frontLeg: { root: farHip, mid: fl.mid, end: fl.end },
    backLeg: { root: nearHip, mid: bl.mid, end: bl.end },
    frontFoot: ffa,
    backFoot: bfa,
    frontHand,
    backHand,
    squash,
  };
}
