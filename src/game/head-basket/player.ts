/**
 * Un giocatore in campo: posizione, velocità, animazione, effetti delle mosse speciali.
 * Le regole su cosa succede quando tira, ruba o schiaccia stanno in match.ts.
 */
import { BALL_R, FLOOR, HEAD_R, HIP_H, TORSO_H, W } from "./config";
import type { Side } from "./court";
import { computePose, type Anim, type Pose, type V } from "./pose";
import { statsOf, type CharDef, type Stats } from "./roster";

/** effetti a tempo (secondi rimasti) */
export type Fx =
  | "root" // fermo (congelato, colpito)
  | "fall" // a terra (caviglie rotte, travolto)
  | "slow"
  | "lag"
  | "slime"
  | "burn"
  | "high"
  | "bow"
  | "shrink"
  | "smoke"
  | "flat"
  | "zap"
  | "shield"
  | "rush"
  | "speed"
  | "board"
  | "carry"
  | "bike"
  | "climb"
  | "king"
  | "big";

export const BAD_FX: Fx[] = ["root", "fall", "slow", "lag", "slime", "burn", "high", "bow", "shrink", "smoke", "flat", "zap"];

export interface Intent {
  left: boolean;
  right: boolean;
  /** salto tenuto premuto (più lo tieni, più salti) */
  jump: boolean;
  /** tiro / ruba: premuto adesso */
  shoot: boolean;
  /** mossa speciale: premuta adesso */
  special: boolean;
  /** doppio tocco su ◀ o ▶: scatto (crossover, step-back, scivolamento in difesa) */
  dash: -1 | 0 | 1;
}

export const NO_INTENT: Intent = { left: false, right: false, jump: false, shoot: false, special: false, dash: 0 };

export interface Pending {
  kind: "jump" | "layup";
  t: number;
}

export interface Dunk {
  t: number;
  x0: number;
  y0: number;
  /** stile: a una mano o "tomahawk" (in corsa) */
  style: 0 | 1;
}

export class Player {
  readonly def: CharDef;
  readonly side: Side;
  readonly stats: Stats;
  cpu: boolean;

  x: number;
  y = FLOOR;
  vx = 0;
  vy = 0;
  dir: 1 | -1;
  grounded = true;

  anim: Anim = "idle";
  animT = 0;
  runPhase = 0;
  crouch = 0;
  /** tempo locale (respiro, oscillazioni) */
  clock = 0;

  fx: Partial<Record<Fx, number>> = {};
  meter = 0;
  score = 0;

  /** secondi con il pallone (8 secondi per tirare) */
  holdT = 0;
  /** per un attimo non può prendere il pallone */
  noPick = 0;
  /** dopo un tentativo di rubata la mano resta "pesante" per un attimo */
  reachLock = 0;
  /** il salto è stato lasciato presto: salto corto */
  jumpCut = false;
  pending: Pending | null = null;
  dunk: Dunk | null = null;
  /** crossover in corso (secondi) e verso */
  cross = 0;
  crossDir: 1 | -1 = 1;
  /** il pallone in palleggio sta sulla mano avanti (+1) o dietro (−1) */
  ballHand: 1 | -1 = 1;
  /** dopo uno step-back il tiro è più libero */
  stepback = 0;
  /** mossa "al prossimo tiro" (masso, tripla, catapulta) */
  armed = 0;
  /** il pirata va oltre l'arco prima di tirare */
  pirateBack = 0;
  /** colpo già dato con la carica (una volta per contatto) */
  ramT = 0;

  /** statistiche della partita */
  fga = 0;
  fgm = 0;
  blocks = 0;
  steals = 0;
  dunks = 0;

  /** memoria del computer */
  ai: Record<string, number | boolean | undefined> = {};

  pose!: Pose;

  constructor(def: CharDef, side: Side, cpu: boolean) {
    this.def = def;
    this.side = side;
    this.cpu = cpu;
    this.stats = statsOf(def);
    this.x = side === 0 ? 300 : W - 300;
    this.dir = side === 0 ? 1 : -1;
  }

  get headR() {
    const k = (this.fx.big ? 1.5 : 1) * (this.fx.shrink ? 0.62 : 1);
    return HEAD_R * this.stats.head * (this.def.headScale ?? 1) * k;
  }

  has(fx: Fx) {
    return (this.fx[fx] ?? 0) > 0;
  }

  /** non controlla il giocatore: congelato, a terra, inchinato */
  get disabled() {
    return this.has("root") || this.has("fall") || this.has("bow");
  }

  setAnim(a: Anim) {
    if (this.anim !== a) {
      this.anim = a;
      this.animT = 0;
    }
  }

  reset(x: number) {
    this.x = x;
    this.y = FLOOR;
    this.vx = this.vy = 0;
    this.grounded = true;
    this.fx = {};
    this.pending = null;
    this.dunk = null;
    this.cross = this.stepback = this.armed = this.pirateBack = this.ramT = 0;
    this.noPick = this.reachLock = 0;
    this.holdT = 0;
    this.anim = "idle";
    this.animT = 0;
    this.ai = {};
    this.dir = this.side === 0 ? 1 : -1;
  }

  /** dove sta il pallone se lo tiene questo giocatore */
  heldBall(): V {
    return heldBallPos({ ...this, airborne: !this.grounded || !!this.pending, dunking: !!this.dunk, headR: this.headR });
  }

  updatePose(ball: V | null, dribbling: boolean) {
    this.pose = computePose({
      x: this.x,
      y: this.y,
      dir: this.dir,
      vx: this.vx,
      vy: this.vy,
      grounded: this.grounded,
      anim: this.anim,
      animT: this.animT,
      runPhase: this.runPhase,
      crouch: this.crouch,
      headR: this.headR,
      ball,
      dribbling,
      clock: this.clock,
    });
    return this.pose;
  }
}

export interface HoldState {
  x: number;
  y: number;
  dir: 1 | -1;
  vx: number;
  clock: number;
  cross: number;
  ballHand: 1 | -1;
  headR: number;
  airborne: boolean;
  dunking: boolean;
}

/** posizione del pallone in mano: palleggio, crossover, pronto al tiro, schiacciata */
export function heldBallPos(s: HoldState): V {
  const d = s.dir;
  const neckY = s.y - HIP_H - TORSO_H;
  // in schiacciata: braccio teso sopra il ferro; in aria: davanti al viso, pronto al tiro
  if (s.dunking) return { x: s.x + d * 26, y: neckY - 62 };
  if (s.airborne) return { x: s.x + d * (s.headR * 0.55 + 18), y: neckY - 6 };
  const running = Math.abs(s.vx) > 60;
  const period = running ? 0.34 : 0.46;
  const u = (s.clock % period) / period;
  const h = BALL_R + 56 * Math.abs(Math.cos(Math.PI * u));
  // crossover: il pallone passa basso da una mano all'altra
  if (s.cross > 0) {
    const k = Math.min(1, (1 - s.cross / 0.28) * 1.6);
    const side = -s.ballHand * 30 + s.ballHand * 60 * k;
    return { x: s.x + d * side, y: FLOOR - BALL_R - 6 - Math.sin(k * Math.PI) * 10 };
  }
  return { x: s.x + d * s.ballHand * 30, y: FLOOR - h };
}
