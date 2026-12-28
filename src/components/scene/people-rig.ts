/**
 * Lo scheletro delle persone che rimettono su il banner: si dice dove vanno mani, piedi e sguardo, e tutto il
 * resto (gomiti, ginocchia, schiena, spalle, dita) si piega di conseguenza. Funzioni pure, senza disegno.
 *
 * Il corpo a riposo guarda verso +z, con la sua sinistra a +x; misure in metri, piedi a zero.
 */
import { cross, dot, norm, sub, type V3 } from "./gl";

/** rotazione: tre colonne */
type R3 = [V3, V3, V3];

export interface Pose {
  /** quanto si abbassa sulle ginocchia (metri) */
  crouch: number;
  /** quanto si piega in avanti (gradi; negativo = si sbilancia all'indietro), quanto gira e piega il busto di lato */
  lean: number;
  twist: number;
  tilt: number;
  /** passo: fase in radianti (un giro = due passi) e ampiezza 0…1 */
  walk: { phase: number; size: number };
  /** le mani, rispetto ai piedi: [sinistra, destra]; null = braccia lungo i fianchi, che accompagnano il passo */
  hands: [V3 | null, V3 | null];
  /** da 0 (braccia libere) a 1 (mani dove dice `hands`) */
  reach: number;
  /** quanto è chiusa ogni mano, 0…1 */
  grip: [number, number];
  /** dove guarda: gradi verso la sua sinistra e verso l'alto */
  look: { side: number; up: number };
  /** pendenza del pavimento lungo z, nel suo sistema: i piedi restano appoggiati */
  slope: V3;
  /** 1 = le mani stringono una corda che scende davanti a lui, 0 = braccia in aria */
  rope: number;
  /** 1 = le mani applaudono: palmo contro palmo, dita in su (le posizioni le dà `clapHands`) */
  clap: number;
}

/** Applauso: verso dove puntano le dita di ogni mano (sinistra, destra). Non sono parallele: ci si batte di traverso. */
const CLAP: [V3, V3] = [[0, 0.64, 0.77], [0, 0.9, 0.44]];
/** dal polso al centro del palmo, e quanto è spessa la mano dalla parte del palmo (metri) */
const PALM = { along: 0.072, thick: 0.024 };
/** I polsi di chi applaude, con i palmi distanti `open` metri; i due palmi si toccano al centro, davanti al petto. */
export const clapHands = (open: number): [V3, V3] =>
  CLAP.map((d, i) => [(i ? -1 : 1) * (PALM.thick + open / 2), 1.33 - d[1] * PALM.along, 0.37 - d[2] * PALM.along]) as [V3, V3];

export interface Rig {
  bones: string[];
  parent: number[];
  /** dove sta ogni articolazione a riposo */
  rest: V3[];
}

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const apply = (m: R3, v: V3): V3 => [0, 1, 2].map((k) => m[0][k] * v[0] + m[1][k] * v[1] + m[2][k] * v[2]) as V3;
const times = (a: R3, b: R3): R3 => b.map((c) => apply(a, c)) as R3;
const flip = (a: R3): R3 => [0, 1, 2].map((k) => [a[0][k], a[1][k], a[2][k]]) as R3;
const ONE: R3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const D = Math.PI / 180;

/** rotazione di `deg` gradi attorno a un asse */
export function turn(axis: V3, deg: number): R3 {
  const [x, y, z] = norm(axis);
  const [c, s] = [Math.cos(deg * D), Math.sin(deg * D)];
  const t = 1 - c;
  return [
    [t * x * x + c, t * x * y + s * z, t * x * z - s * y],
    [t * x * y - s * z, t * y * y + c, t * y * z + s * x],
    [t * x * z + s * y, t * y * z - s * x, t * z * z + c],
  ];
}
/** terna con y lungo `dir` e x il più vicino possibile a `hinge` */
function frame(dir: V3, hinge: V3): R3 {
  const y = norm(dir);
  const x = norm(add(hinge, y, -dot(hinge, y)));
  return [x, y, cross(x, y)];
}
/** due ossa verso la meta: dove sta l'articolazione in mezzo e dove arriva l'estremità */
function bend(a: V3, goal: V3, l1: number, l2: number, pole: V3): { mid: V3; end: V3; hinge: V3 } {
  const d = sub(goal, a);
  const far = Math.hypot(...d) || 1e-6;
  // mai del tutto teso: un braccio dritto come un bastone non è umano
  const reach = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(far, (l1 + l2) * 0.992));
  const dir = norm(d);
  const along = Math.max(-l1, Math.min(l1, (l1 * l1 + reach * reach - l2 * l2) / (2 * reach)));
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const side = norm(add(pole, dir, -dot(pole, dir)));
  return { mid: add(add(a, dir, along), side, out), end: add(a, dir, reach), hinge: norm(cross(side, dir)) };
}

/**
 * Un passo (u da 0 a 1): il tallone tocca, il piede si appoggia, spinge con la punta e torna avanti.
 * Dà la posizione lungo la strada (−1…1), l'altezza e l'inclinazione (positiva = punta in su).
 */
export function step(u: number): { z: number; lift: number; pitch: number } {
  const t = ((u % 1) + 1) % 1;
  const ease = (x: number) => x * x * (3 - 2 * x);
  const STAND = 0.6;
  if (t < STAND) {
    const k = t / STAND;
    const pitch = k < 0.18 ? 20 * (1 - ease(k / 0.18)) : k > 0.62 ? -46 * ease((k - 0.62) / 0.38) : 0;
    return { z: 1 - 2 * k, lift: 0, pitch };
  }
  const k = (t - STAND) / (1 - STAND);
  return { z: -1 + 2 * ease(k), lift: Math.sin(Math.PI * k) ** 1.3, pitch: -46 + 66 * ease(Math.min(1, k * 1.15)) };
}

export class Skeleton {
  private readonly id: Record<string, number>;
  private readonly rot: R3[];
  private readonly at: V3[];
  /** tre vec4 per osso: quello che lo shader applica ai vertici a riposo */
  readonly matrices: Float32Array;
  /** scala delle misure date per una persona di 1,85 */
  readonly k: number;

  constructor(
    private readonly rig: Rig,
    tall: number,
  ) {
    this.id = Object.fromEntries(rig.bones.map((b, i) => [b, i]));
    this.rot = rig.bones.map(() => ONE);
    this.at = rig.bones.map(() => [0, 0, 0]);
    this.matrices = new Float32Array(rig.bones.length * 12);
    this.k = tall / 1.85;
  }
  index(b: string) {
    return this.id[b];
  }
  private rest(b: string) {
    return this.rig.rest[this.id[b]];
  }
  /** dov'è un'articolazione nella posa di adesso */
  joint(b: string) {
    return this.at[this.id[b]];
  }
  private set(b: string, r: R3, at?: V3) {
    const i = this.id[b];
    this.rot[i] = r;
    this.at[i] = at ?? this.follow(i);
  }
  /** il punto a cui un osso è attaccato, trascinato dal padre */
  private follow(i: number): V3 {
    const p = this.rig.parent[i];
    return p < 0 ? [0, 0, 0] : add(this.at[p], apply(this.rot[p], sub(this.rig.rest[i], this.rig.rest[p])));
  }

  /** quanta strada fa in due passi, in metri */
  get stride() {
    return 1.2 * this.k;
  }

  pose(p: Pose) {
    const { k } = this;
    const w = p.walk.size;
    const f = p.walk.phase;
    const ground = (v: V3) => p.slope[0] * v[0] + p.slope[2] * v[2];

    // ---- bacino: scende sulle ginocchia, oscilla sul piede d'appoggio
    const hip = this.rest("pelvis");
    const drop = p.crouch * k + w * (0.028 + 0.014 * Math.cos(2 * f)) * k + 0.012;
    const pelvis: V3 = [hip[0] + w * 0.018 * Math.cos(f) * k + p.tilt * 0.0012, hip[1] - drop, hip[2] - p.crouch * 0.42 * k - p.lean * 0.0014];
    const root = times(turn([0, 1, 0], w * -7 * Math.cos(f) + p.twist * 0.3), times(turn([0, 0, 1], w * 2.5 * Math.cos(f) + p.tilt * 0.2), turn([1, 0, 0], p.crouch * 60 + p.lean * 0.35 + w * 2)));
    this.set("Root", ONE, [0, 0, 0]);
    this.set("pelvis", root, pelvis);

    // ---- schiena: tre vertebre si dividono il movimento, le spalle vanno al contrario del bacino
    let r = root;
    const third = times(turn([0, 1, 0], (w * 14 * Math.cos(f) + p.twist * 0.7) / 3), times(turn([0, 0, 1], (p.tilt * 0.8 - w * 2.5 * Math.cos(f)) / 3), turn([1, 0, 0], (p.lean * 0.65 - p.crouch * 30) / 3)));
    for (const b of ["spine_01", "spine_02", "spine_03"]) this.set(b, (r = times(r, third)));
    const chest = r;
    // la testa resta dritta verso dove guarda, qualunque cosa faccia la schiena
    const gaze = times(turn([0, 1, 0], p.look.side), turn([1, 0, 0], -p.look.up));
    const half: R3 = [0, 1, 2].map((c) => norm(mix(chest[c], gaze[c], 0.45))) as R3;
    const neck = frame(half[1], half[0]);
    this.set("neck_01", neck);
    this.set("head", frame(gaze[1], gaze[0]));

    [1, -1].forEach((s, i) => {
      const n = (b: string) => `${b}_${s > 0 ? "l" : "r"}`;
      // ---- gamba
      const phase = f / (2 * Math.PI) + (i ? 0.5 : 0);
      const g = step(phase);
      const [restHip, restKnee, restAnkle, restBall] = [this.rest(n("thigh")), this.rest(n("calf")), this.rest(n("foot")), this.rest(n("ball"))];
      const open = (0.105 - 0.035 * w) * k + p.crouch * 0.2;
      const pitch = g.pitch * w;
      // si gira attorno al tallone quando arriva, attorno alla punta quando spinge
      const heel: V3 = [0, 0, -0.045 * k];
      const flat: V3 = [s * open, 0, w * g.z * 0.3 * this.stride + (1 - w) * (i ? -0.035 : 0.05) * k];
      const toes: V3 = [0, 0.012, restBall[2] - restAnkle[2]];
      const pivot = pitch > 0 ? heel : toes;
      const swing = turn([1, 0, 0], -pitch);
      const arm = sub([0, restAnkle[1], 0], pivot);
      const ankle = add(add(add(flat, pivot), apply(swing, arm)), [0, w * g.lift * 0.055 * k + ground(flat), 0]);
      const start = this.follow(this.id[n("thigh")]);
      const [thigh, shin] = [Math.hypot(...sub(restKnee, restHip)), Math.hypot(...sub(restAnkle, restKnee))];
      const leg = bend(start, ankle, thigh, shin, [s * (0.12 + p.crouch), 0, 1]);
      const restHinge = (d: V3) => cross(norm(add([0, 0, 1], d, -d[2])), d);
      const [d1, d2] = [norm(sub(restKnee, restHip)), norm(sub(restAnkle, restKnee))];
      this.set(n("thigh"), times(frame(sub(leg.mid, start), leg.hinge), flip(frame(d1, restHinge(d1)))), start);
      this.set(n("calf"), times(frame(sub(leg.end, leg.mid), leg.hinge), flip(frame(d2, restHinge(d2)))), leg.mid);
      // il piede a riposo guarda un po' in fuori: resta così
      const foot = times(turn([0, 1, 0], s * (4 - 8 * w)), swing);
      this.set(n("foot"), foot, leg.end);
      // mentre spinge la punta resta a terra
      this.set(n("ball"), pitch < 0 && g.lift === 0 ? times(turn([1, 0, 0], pitch * 0.85), foot) : foot);

      // ---- spalla e braccio
      const goal = p.hands[i];
      const [restCl, restSh, restEl, restWr] = [this.rest(n("clavicle")), this.rest(n("upperarm")), this.rest(n("lowerarm")), this.rest(n("hand"))];
      const [upper, fore] = [Math.hypot(...sub(restEl, restSh)), Math.hypot(...sub(restWr, restEl))];
      const base = add(this.at[this.id.spine_03], apply(chest, sub(restSh, this.rig.rest[this.id.spine_03])));
      // braccio libero: scende lungo il fianco, un po' piegato, e va avanti con la gamba opposta
      const back = -Math.cos(f + (i ? Math.PI : 0)) * w;
      const hang: V3 = add(base, apply(root, [s * (0.075 + 0.02 * w) * k, -(upper + fore) * (0.955 - 0.05 * Math.max(0, back) * w), (0.06 + back * 0.2) * k]));
      // sulla corda il pugno guarda avanti con il pollice in su, e il polso sta dietro e sotto
      const fist: V3 = norm([-s * 0.15, 0.62, 0.8]);
      const spot: V3 | null = goal && add([goal[0] * k, goal[1] * k, goal[2] * k], add([-s * 0.03, 0, 0], fist, 0.085), -p.rope);
      const target = spot ? mix(hang, spot, p.reach) : hang;
      // la spalla sale insieme alla mano
      const high = Math.max(0, Math.min(1, (target[1] - base[1] + 0.1) / 0.6));
      const ahead = Math.max(-0.4, Math.min(1, (target[2] - base[2]) / 0.5));
      const cl = times(chest, times(turn([0, 0, 1], s * (30 * high - 4)), turn([0, 1, 0], -s * 12 * ahead)));
      this.set(n("clavicle"), cl);
      const shoulder = add(this.at[this.id[n("clavicle")]], apply(cl, sub(restSh, restCl)));
      const loose: V3 = [s * 0.35, 0, -1];
      // applaudendo i gomiti stanno bassi, vicino ai fianchi
      const work: V3 = mix(mix([s, -0.35, 0.1], [s * 0.75, -0.8, -0.35], p.rope), [s * 0.55, -1, -0.25], p.clap);
      const pole = mix(loose, work, goal ? p.reach : 0);
      const a = bend(shoulder, target, upper, fore, pole);
      const [u1, u2] = [norm(sub(restEl, restSh)), norm(sub(restWr, restEl))];
      const reach = norm(sub(restWr, restSh));
      const restSide = norm(add(sub(restEl, restSh), reach, -dot(sub(restEl, restSh), reach)));
      const restAxis = norm(cross(restSide, reach));
      this.set(n("upperarm"), times(frame(sub(a.mid, shoulder), a.hinge), flip(frame(u1, restAxis))), shoulder);
      const forearm = times(frame(sub(a.end, a.mid), a.hinge), flip(frame(u2, restAxis)));

      // ---- mano: prosegue l'avambraccio; il palmo guarda la gamba, la corda quando stringe, l'altra mano quando applaude
      const [index, pinky, middle] = [this.rest(n("index_01")), this.rest(n("pinky_01")), this.rest(n("middle_01"))];
      const restDir = norm(sub(middle, restWr));
      const restPalm = norm(cross(sub(pinky, restWr), sub(index, restWr)).map((v) => v * s) as V3);
      const busy = goal ? p.reach : 0;
      const palms = busy * p.clap;
      const along = norm(mix(norm(mix(norm(sub(a.end, a.mid)), fist, 0.8 * busy * p.rope)), CLAP[i], palms));
      const inward: V3 = mix(mix([-s, 0, 0.12], mix([-s * 0.75, 0, 0.66], [-s, 0.05, 0.1], p.rope), busy), [-s, 0, 0], palms);
      const want = frame(along, inward);
      const own = frame(restDir, restPalm);
      const hand = times(want, flip(own));
      // metà della torsione la fa l'avambraccio, come il radio attorno all'ulna
      const twisted = this.untwist(forearm, hand, u2);
      this.set(n("lowerarm"), twisted, a.mid);
      this.set(n("hand"), hand, a.end);
      // le dita a riposo sono un po' chiuse; applaudendo si stendono, se no entrano nell'altra mano
      const c = (0.22 + 0.78 * p.grip[i]) * (1 - 0.8 * palms);
      for (const [finger, spread] of [["index", 0], ["middle", 1], ["ring", 2], ["pinky", 3]] as const) {
        let q = hand;
        for (const [j, deg] of [[1, 62], [2, 88], [3, 52]] as const) {
          const [from, to] = [this.rest(n(`${finger}_0${j}`)), j < 3 ? this.rest(n(`${finger}_0${j + 1}`)) : null];
          const dir = to ? norm(sub(to, from)) : norm(sub(from, this.rest(n(`${finger}_02`))));
          const axis = norm(cross(dir, restPalm));
          q = times(q, turn(axis, deg * (c + (c < 0.5 ? spread * 0.05 : 0))));
          this.set(n(`${finger}_0${j}`), q);
        }
      }
      // il pollice si chiude sopra le dita
      let t = hand;
      const thumb = [1, 2, 3].map((j) => this.rest(n(`thumb_0${j}`)));
      const across = norm(add(sub(this.rest(n("ring_01")), thumb[1]), restPalm, 0.055));
      for (const [j, deg] of [[1, 22], [2, 38], [3, 46]] as const) {
        const dir = norm(sub(thumb[Math.min(2, j)], thumb[Math.min(1, j - 1)]));
        t = times(t, turn(cross(dir, across), deg * (0.12 + 0.88 * p.grip[i]) * (1 - palms)));
        this.set(n(`thumb_0${j}`), t);
      }
    });

    this.rig.bones.forEach((_, i) => {
      const m = this.rot[i];
      const o = sub(this.at[i], apply(m, this.rig.rest[i]));
      for (let row = 0; row < 3; row++) this.matrices.set([m[0][row], m[1][row], m[2][row], o[row]], i * 12 + row * 4);
    });
    return this.matrices;
  }

  /** gira l'avambraccio attorno a sé stesso di metà di quello che manca per arrivare alla mano */
  private untwist(fore: R3, hand: R3, axis: V3): R3 {
    const side = norm(Math.abs(axis[1]) > 0.8 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
    const y = apply(fore, axis);
    const [a, b] = [apply(fore, side), apply(hand, side)];
    const flatB = norm(add(b, y, -dot(b, y)));
    const angle = Math.atan2(dot(cross(a, flatB), y), dot(a, flatB)) / D;
    return times(turn(y, Math.max(-75, Math.min(75, angle * 0.5))), fore);
  }
}
