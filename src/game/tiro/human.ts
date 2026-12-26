/**
 * Lo scheletro del giocatore: dalle mani, dai piedi e dall'inclinazione del busto trova dove va ogni osso.
 * Il modello guarda verso −z (il canestro) e ha la destra a +x. Misure in metri.
 */
import { cross, dot, norm, sub, type V3 } from "@/components/scene/gl";

export const BONES = ["Hips", "Spine02", "Spine01", "Spine", "neck", "Head", "LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand", "RightShoulder", "RightArm", "RightForeArm", "RightHand", "LeftUpLeg", "LeftLeg", "LeftFoot", "LeftToeBase", "RightUpLeg", "RightLeg", "RightFoot", "RightToeBase"] as const;
export type Bone = (typeof BONES)[number];
export type Joints = Record<Bone, V3>;

export interface HandPose {
  /** il polso, rispetto ai piedi */
  at: V3;
  /** dove puntano le dita e da che parte guarda il palmo */
  fingers?: V3;
  palm?: V3;
  /** da che parte sporge il gomito */
  elbow?: V3;
}
export interface FootPose {
  /** la caviglia, rispetto al centro fra i piedi */
  at: V3;
  /** gradi: punta in giù (+) e punta in fuori (+) */
  down?: number;
  out?: number;
}
export interface HumanPose {
  /** abbassamento e spostamento del bacino */
  hips: V3;
  /** gradi: busto in avanti (+), di lato (+ destra), torsione (+ spalla destra indietro) */
  lean: number;
  side?: number;
  twist?: number;
  hands: [HandPose, HandPose];
  feet: [FootPose, FootPose];
  /** gradi: testa in su (+) e verso destra (+) */
  look?: number;
  turn?: number;
}

type M = [V3, V3, V3]; // colonne
const apply = (m: M, v: V3): V3 => [m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]];
const times = (a: M, b: M): M => [apply(a, b[0]), apply(a, b[1]), apply(a, b[2])];
const back = (m: M): M => [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const rad = Math.PI / 180;
const rotX = (d: number): M => [[1, 0, 0], [0, Math.cos(d * rad), Math.sin(d * rad)], [0, -Math.sin(d * rad), Math.cos(d * rad)]];
const rotY = (d: number): M => [[Math.cos(d * rad), 0, -Math.sin(d * rad)], [0, 1, 0], [Math.sin(d * rad), 0, Math.cos(d * rad)]];
const rotZ = (d: number): M => [[Math.cos(d * rad), Math.sin(d * rad), 0], [-Math.sin(d * rad), Math.cos(d * rad), 0], [0, 0, 1]];
/** terna con il primo asse lungo d e il secondo verso p */
const frame = (d: V3, p: V3): M => {
  const x = norm(d);
  const k = dot(p, x);
  let y = sub(p, [x[0] * k, x[1] * k, x[2] * k]);
  if (Math.hypot(...y) < 1e-4) y = cross(x, Math.abs(x[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
  y = norm(y);
  return [x, y, cross(x, y)];
};
/** la rotazione che porta una terna sull'altra */
const between = (d0: V3, p0: V3, d1: V3, p1: V3): M => times(frame(d1, p1), back(frame(d0, p0)));
/** due ossa verso la meta: dove sta il gomito (o il ginocchio) e dove arriva l'estremità */
function reach(a: V3, goal: V3, l1: number, l2: number, pole: V3): [V3, V3, V3] {
  const d = sub(goal, a);
  const far = Math.hypot(...d) || 1e-6;
  const r = Math.max(Math.abs(l1 - l2) + 0.02, Math.min(far, (l1 + l2) * 0.997));
  const dir: V3 = [d[0] / far, d[1] / far, d[2] / far];
  const k = dot(pole, dir);
  const side = norm(sub(pole, [dir[0] * k, dir[1] * k, dir[2] * k]));
  const along = (l1 * l1 + r * r - l2 * l2) / (2 * r);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  return [add(add(a, dir, along), side, out), add(a, dir, r), side];
}
const size = (a: V3, b: V3) => Math.hypot(...sub(a, b));

/** Le ossa come righe 3×4, pronte per lo shader: portano un punto della posa di partenza in quella di adesso. */
export function pose(rest: Joints, p: HumanPose, out: Float32Array): { bones: Float32Array; head: { at: V3; turn: M }; hands: [V3, V3] } {
  const put = (b: Bone, r: M, at: V3) => {
    const k = BONES.indexOf(b) * 12;
    const o = rest[b];
    const m = apply(r, o);
    for (let row = 0; row < 3; row++) out.set([r[0][row], r[1][row], r[2][row], at[row] - m[row]], k + row * 4);
  };
  // ---- bacino e colonna: l'inclinazione si divide fra le vertebre
  const at: Partial<Joints> = {};
  const hip = add(rest.Hips, p.hips);
  const bend = (k: number): M => times(rotY((p.twist ?? 0) * -k), times(rotZ((p.side ?? 0) * -k), rotX(-p.lean * k)));
  const share = { Hips: 0.42, Spine02: 0.62, Spine01: 0.84, Spine: 1 };
  let last: Bone = "Hips";
  let turn = bend(share.Hips);
  let here = hip;
  put("Hips", turn, here);
  at.Hips = here;
  for (const b of ["Spine02", "Spine01", "Spine"] as const) {
    here = add(here, apply(turn, sub(rest[b], rest[last])));
    turn = bend(share[b]);
    put(b, turn, here);
    at[b] = here;
    last = b;
  }
  const chest = turn;
  const spine = here;
  const neck = add(spine, apply(chest, sub(rest.neck, rest.Spine)));
  // la testa compensa il busto e guarda dove deve
  const headTurn = times(rotY(-(p.turn ?? 0)), rotX(p.look ?? 0));
  const half = times(rotY(-(p.turn ?? 0) * 0.5), rotX(((p.look ?? 0) - p.lean) * 0.5));
  put("neck", half, neck);
  const head = add(neck, apply(half, sub(rest.Head, rest.neck)));
  put("Head", headTurn, head);

  // ---- braccia
  const wrists = (["Left", "Right"] as const).map((s, i): V3 => {
    const h = p.hands[i];
    const [cl, ar, fo, ha] = [`${s}Shoulder`, `${s}Arm`, `${s}ForeArm`, `${s}Hand`] as Bone[];
    const sx = i ? 1 : -1;
    const root = add(spine, apply(chest, sub(rest[cl], rest.Spine)));
    const plain = add(root, apply(chest, sub(rest[ar], rest[cl])));
    // la spalla sale quando il braccio va sopra la testa
    const up = Math.max(0, Math.min(1, (h.at[1] - plain[1] + 0.1) / 0.55));
    const clav = times(times(chest, rotZ(sx * 24 * up)), rotY(sx * 10 * Math.max(0, Math.min(1, (plain[2] - h.at[2]) * 2))));
    put(cl, clav, root);
    const joint = add(root, apply(clav, sub(rest[ar], rest[cl])));
    const pole = h.elbow ?? ([sx * 0.7, -0.75, 0.45] as V3);
    const [elbow, wrist, side] = reach(joint, h.at, size(rest[ar], rest[fo]), size(rest[fo], rest[ha]), pole);
    // nella posa di partenza il gomito guarda indietro e un po' in fuori
    const p0: V3 = [sx * 0.35, 0, 1];
    put(ar, between(sub(rest[fo], rest[ar]), p0, sub(elbow, joint), side), joint);
    const f0 = sub(rest[ha], rest[fo]);
    const f1 = sub(wrist, elbow);
    // mano: nella posa di partenza le dita seguono l'avambraccio e il palmo guarda la coscia
    const palm0: V3 = [-sx * 0.86, -0.3, 0.42];
    const fingers = h.fingers ?? f1;
    const free = between(f0, p0, f1, side);
    const hand = h.palm ? between(f0, palm0, fingers, h.palm) : h.fingers ? between(f0, p0, fingers, side) : free;
    // il polso non si avvita da solo: l'avambraccio fa metà del giro
    const mid = add(norm(apply(free, p0)), norm(apply(hand, p0)));
    put(fo, Math.hypot(...mid) > 0.2 ? between(f0, p0, f1, mid) : free, elbow);
    put(ha, hand, wrist);
    return add(wrist, apply(hand, norm(f0)), 0.09);
  }) as [V3, V3];

  // ---- gambe
  (["Left", "Right"] as const).forEach((s, i) => {
    const f = p.feet[i];
    const [th, sh, fo, to] = [`${s}UpLeg`, `${s}Leg`, `${s}Foot`, `${s}ToeBase`] as Bone[];
    const sx = i ? 1 : -1;
    const joint = add(hip, apply(bend(share.Hips * 0.5), sub(rest[th], rest.Hips)));
    const out = (f.out ?? 8) * sx;
    const pole = apply(rotY(-out), [0, 0, -1]);
    const [knee, ankle] = reach(joint, f.at, size(rest[th], rest[sh]), size(rest[sh], rest[fo]), pole);
    const p0: V3 = [sx * 0.12, 0, -1];
    put(th, between(sub(rest[sh], rest[th]), p0, sub(knee, joint), pole), joint);
    put(sh, between(sub(rest[fo], rest[sh]), p0, sub(ankle, knee), pole), knee);
    const foot = times(rotY(-out), rotX(-(f.down ?? 0)));
    put(fo, foot, ankle);
    const toe = add(ankle, apply(foot, sub(rest[to], rest[fo])));
    // le dita restano a terra mentre il tallone si alza
    put(to, times(rotY(-out), rotX(-Math.max(0, (f.down ?? 0) - 38))), toe);
  });
  return { bones: out, head: { at: head, turn: headTurn }, hands: wrists };
}
