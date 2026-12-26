/** Come si muove il giocatore: palleggio, tiro, corsa, esultanze. Ogni funzione dà la posa e dove sta il pallone. */
import type { V3 } from "@/components/scene/gl";
import type { HumanPose } from "./human";

export interface Move {
  pose: HumanPose;
  /** il pallone, rispetto ai piedi; null = non ce l'ha */
  ball: V3 | null;
  /** quanto è staccato da terra */
  up: number;
}
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (v: number) => {
  const u = clamp(v);
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const mix = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Passa da una posa all'altra. */
export function blend(a: HumanPose, b: HumanPose, k: number): HumanPose {
  const n = (x: number | undefined, y: number | undefined, d = 0) => lerp(x ?? d, y ?? d, k);
  const v = (x: V3 | undefined, y: V3 | undefined): V3 | undefined => (x && y ? mix(x, y, k) : k < 0.5 ? x : y);
  return {
    hips: mix(a.hips, b.hips, k),
    lean: n(a.lean, b.lean),
    side: n(a.side, b.side),
    twist: n(a.twist, b.twist),
    look: n(a.look, b.look),
    turn: n(a.turn, b.turn),
    hands: [0, 1].map((i) => ({ at: mix(a.hands[i].at, b.hands[i].at, k), fingers: v(a.hands[i].fingers, b.hands[i].fingers), palm: v(a.hands[i].palm, b.hands[i].palm), elbow: v(a.hands[i].elbow, b.hands[i].elbow) })) as HumanPose["hands"],
    feet: [0, 1].map((i) => ({ at: mix(a.feet[i].at, b.feet[i].at, k), down: n(a.feet[i].down, b.feet[i].down), out: n(a.feet[i].out, b.feet[i].out, 8) })) as HumanPose["feet"],
  };
}

const ANKLE = 0.145;
const E_R: V3 = [0.75, -0.6, 0.6];
const E_L: V3 = [-0.75, -0.6, 0.6];

/** a terra, largo sulle gambe, il pallone rimbalza a destra */
export function dribble(t: number): Move {
  const u = (t / 0.6) % 1;
  // su e giù: morbido sotto la mano, secco sul pavimento
  const y = 0.8 - 0.68 * (1 - Math.abs(2 * u - 1)) ** 1.55;
  const ball: V3 = [0.46, y, -0.2];
  const press = Math.max(0, Math.cos(u * Math.PI * 2));
  const beat = 0.012 * Math.cos(u * Math.PI * 2);
  return {
    up: 0,
    ball,
    pose: {
      hips: [-0.01, -0.15 - beat, 0.05],
      lean: 25 + beat * 120,
      side: 3,
      twist: 9,
      look: 13,
      turn: -5,
      hands: [
        { at: [-0.4, 1.0 + beat, -0.24], fingers: [0.25, -0.25, -1], palm: [0.4, -1, 0.1], elbow: E_L },
        { at: [0.44, Math.max(0.885, y + 0.11) + 0.02 * (1 - press), -0.13], fingers: [0.05, -0.4, -1], palm: [0, -1, 0.3], elbow: E_R },
      ],
      feet: [
        { at: [-0.25, ANKLE, -0.2], out: 12 },
        { at: [0.25, ANKLE + 0.02, 0.24], out: 26, down: 14 },
      ],
    },
  };
}

/** le mani attorno al pallone: in basso di lato, sopra la testa con la destra dietro */
function grip(ball: V3, high: number): HumanPose["hands"] {
  return [
    { at: plus(ball, mix([-0.17, -0.03, 0.1], [-0.15, -0.09, 0.06], high)), fingers: mix([0.35, -0.1, -1], [0.2, 1, -0.15], high), palm: mix([1, 0.1, 0.2], [1, -0.1, -0.1], high), elbow: mix([-0.8, -0.7, 0.4], [-0.9, -0.5, -0.1], high) },
    { at: plus(ball, mix([0.17, -0.03, 0.1], [0.035, -0.155, 0.1], high)), fingers: mix([-0.35, -0.1, -1], [0, 0.9, 0.35], high), palm: mix([-1, 0.1, 0.2], [0, 0.4, -1], high), elbow: mix([0.8, -0.7, 0.4], [0.35, -0.55, -0.75], high) },
  ];
}
const LOW: V3 = [0.12, 1.0, -0.38];
const SET: V3 = [0.05, 1.99, -0.2];

/** si raccoglie mentre il dito scorre (k 0…1) */
export function gather(k: number): Move {
  const ball = mix([0.3, 0.85, -0.3], LOW, smooth(k));
  return {
    up: 0,
    ball,
    pose: { hips: [0, -0.2, 0.05], lean: 20, side: 0, twist: 4, look: 14, turn: 0, hands: grip(ball, 0), feet: [{ at: [-0.17, ANKLE, -0.1], out: 8 }, { at: [0.17, ANKLE, 0.06], out: 12 }] },
  };
}

/** quando il pallone lascia le mani, e il punto più alto del salto */
export const RELEASE = 0.4;
const TAKE = 0.17;
const AIR = 0.25;
const HOP = 0.36;
/** dal gesto finito al canestro: t secondi da quando si è alzato il dito */
export function shoot(t: number): Move {
  const v = (t - TAKE - AIR) / AIR;
  const up = Math.abs(v) < 1 ? HOP * (1 - v * v) : 0;
  const rise = smooth((t - 0.04) / 0.3);
  const ball = mix(LOW, SET, rise);
  // la frustata del polso
  const snap = smooth((t - RELEASE + 0.03) / 0.09);
  const land = Math.exp(-(((t - TAKE - 2 * AIR - 0.05) / 0.075) ** 2));
  const relax = smooth((t - 0.86) / 0.3);
  const hands = grip(ball, rise);
  const done: HumanPose["hands"] = [
    { at: [-0.2, 1.84, -0.26], fingers: [0.15, 1, -0.3], palm: [0.9, 0, -0.4], elbow: [-0.9, -0.5, 0] },
    { at: [0.1, 1.93, -0.36], fingers: [0, -0.55, -1], palm: [0, -1, 0.5], elbow: [0.45, -0.6, -0.4] },
  ];
  const deep = 0.22 * Math.sin(Math.PI * clamp(t / (TAKE + 0.06))) ** 1.2 * (t < TAKE + 0.06 ? 1 : 0);
  const air = clamp(up / 0.12);
  const pose: HumanPose = {
    hips: [0, -0.05 - deep - 0.13 * land, 0.03],
    lean: lerp(18, 3, rise) + 8 * land,
    side: 0,
    twist: lerp(4, -6, rise),
    look: lerp(14, 22, rise),
    turn: 0,
    hands: [0, 1].map((i) => ({ at: mix(hands[i].at, done[i].at, snap), fingers: mix(hands[i].fingers!, done[i].fingers!, snap), palm: mix(hands[i].palm!, done[i].palm!, snap), elbow: mix(hands[i].elbow!, done[i].elbow!, snap) })) as HumanPose["hands"],
    feet: [
      { at: [-0.13, ANKLE + 0.05 * air, -0.06 + 0.03 * air], out: 8, down: 46 * air },
      { at: [0.13, ANKLE + 0.035 * air, 0.04 + 0.06 * air], out: 10, down: 50 * air },
    ],
  };
  return { up, ball: t < RELEASE ? ball : null, pose: relax ? blend(pose, watch(t), relax) : pose };
}

/** guarda il tiro, braccia morbide */
export function watch(t: number): HumanPose {
  const b = 0.01 * Math.sin(t * 2.4);
  return {
    hips: [0, -0.07 + b, 0.03],
    lean: 9,
    look: 16,
    twist: 0,
    side: 0,
    turn: 0,
    hands: [
      { at: [-0.34, 1.0 + b, -0.16], fingers: [0.2, -0.8, -0.6], palm: [0.9, -0.1, 0.3], elbow: E_L },
      { at: [0.34, 1.0 + b, -0.16], fingers: [-0.2, -0.8, -0.6], palm: [-0.9, -0.1, 0.3], elbow: E_R },
    ],
    feet: [{ at: [-0.17, ANKLE, -0.08], out: 10 }, { at: [0.17, ANKLE, 0.08], out: 14 }],
  };
}

/** corsa in palleggio verso il posto nuovo; phase in radianti */
export function run(phase: number, size: number): Move {
  const leg = (o: number, sx: number) => {
    const a = phase + o;
    const lift = Math.max(0, Math.sin(a));
    return { at: [sx * 0.1, ANKLE + 0.3 * lift * size, -0.36 * Math.cos(a) * size] as V3, down: 45 * Math.max(0, Math.sin(a + 0.9)) * size, out: 6 };
  };
  const arm = Math.cos(phase);
  const u = (phase / (Math.PI * 2)) % 1;
  const y = 0.95 - 0.83 * (1 - Math.abs(2 * u - 1)) ** 1.5;
  return {
    up: 0.04 * Math.abs(Math.sin(phase)) * size,
    ball: [0.42, y, -0.42],
    pose: {
      hips: [0, -0.09, 0],
      lean: 15 * size + 6,
      side: 0,
      twist: 7 * arm,
      look: 8,
      turn: 0,
      hands: [
        { at: [-0.27, 1.08 + 0.1 * arm, -0.12 - 0.26 * arm], fingers: [0.2, 0.2, -1], palm: [1, 0, 0], elbow: [-0.4, -0.5, 1] },
        { at: [0.4, Math.max(0.94, y + 0.11), -0.33], fingers: [0, -0.3, -1], palm: [0, -1, 0.2], elbow: E_R },
      ],
      feet: [leg(0, -1), leg(Math.PI, 1)],
    },
  };
}

/** esultanze: t secondi dall'inizio */
export function cheer(kind: string, t: number): { pose: HumanPose; up: number; spin: number } {
  const beat = Math.sin(t * 15);
  const base = watch(t);
  if (kind === "gorilla") {
    const hit = (s: number): V3 => [s * (0.1 + 0.17 * Math.max(0, s * beat)), 1.3, -0.2 - 0.14 * Math.max(0, s * beat)];
    return { up: 0, spin: 0, pose: { ...base, hips: [0, -0.16, 0.05], lean: -4, look: 26, hands: [{ at: hit(-1), fingers: [1, 0, -0.2], palm: [0, 0, 1], elbow: [-1, 0.1, -0.2] }, { at: hit(1), fingers: [-1, 0, -0.2], palm: [0, 0, 1], elbow: [1, 0.1, -0.2] }], feet: [{ at: [-0.27, ANKLE, -0.02], out: 20 }, { at: [0.27, ANKLE, 0.02], out: 20 }] } };
  }
  if (kind === "pistole") return { up: 0, spin: 0, pose: { ...base, lean: 4, look: 10, hands: [{ at: [-0.27, 1.62 + 0.02 * beat, -0.08], fingers: [0.9, 0.25, 0.1], palm: [0, -0.2, -1], elbow: [-1, 0.2, 0] }, { at: [0.27, 1.62 - 0.02 * beat, -0.08], fingers: [-0.9, 0.25, 0.1], palm: [0, -0.2, -1], elbow: [1, 0.2, 0] }] } };
  if (kind === "elicottero") return { up: 0.2 * Math.sin(Math.PI * clamp(t / 1.6)), spin: 720 * smooth(t / 1.6), pose: { ...base, lean: 2, hands: [{ at: [-0.75, 1.5, 0], fingers: [-1, 0, 0], palm: [0, -1, 0] }, { at: [0.75, 1.5, 0], fingers: [1, 0, 0], palm: [0, -1, 0] }] } };
  const hop = Math.abs(Math.sin(t * 6));
  return { up: 0.16 * hop, spin: 0, pose: { ...base, lean: 0, look: 24, hands: [{ at: [-0.28, 1.9 + 0.03 * beat, -0.08], fingers: [0, 1, 0], palm: [0, 0, -1], elbow: [-1, -0.2, 0.2] }, { at: [0.28, 1.9 + 0.03 * beat, -0.08], fingers: [0, 1, 0], palm: [0, 0, -1], elbow: [1, -0.2, 0.2] }], feet: [{ at: [-0.16, ANKLE, 0], down: 40 * hop, out: 10 }, { at: [0.16, ANKLE, 0.02], down: 40 * hop, out: 10 }] } };
}
/** fermo con il pallone sul fianco, nei menu */
export function stand(t: number): Move {
  const b = 0.006 * Math.sin(t * 1.9);
  const ball: V3 = [0.36, 1.03, -0.02];
  return {
    up: 0,
    ball,
    pose: {
      hips: [-0.03, -0.03 + b, 0],
      lean: 1,
      side: -2,
      twist: 0,
      look: 2,
      turn: 0,
      hands: [
        { at: [-0.31, 0.93 + b, -0.02], fingers: [0.05, -1, -0.12], palm: [1, 0, 0.2], elbow: [-0.6, -0.2, 0.8] },
        { at: [0.43, 0.93 + b, -0.06], fingers: [-0.1, 0.1, -1], palm: [-0.8, 0.6, 0.1], elbow: [0.9, -0.1, 0.6] },
      ],
      feet: [{ at: [-0.15, ANKLE, 0], out: 14 }, { at: [0.15, ANKLE, -0.03], out: 18 }],
    },
  };
}
