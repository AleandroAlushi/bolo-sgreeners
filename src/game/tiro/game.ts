/**
 * Mette insieme tutto: chi tira, i palloni in volo, la telecamera, il fuoco. Un fotogramma alla volta.
 * I comandi sono due soli, press() e release(), con l'ora esatta del tocco: il giudizio non dipende
 * da quanti fotogrammi al secondo fa il telefono.
 */
import type { V3 } from "@/components/scene/gl";
import type { MannequinPose } from "@/components/scene/mannequin";
import { Haptic, Sound } from "./audio";
import { NO_COURT, type CourtLevels, type Rules } from "./career";
import { CONFIG, DISTANCES, METER, READY, type Distance, type PlaceId } from "./config";
import { Net } from "./net";
import { Renderer, spun, type BallDraw, type Flame, type Look, type M3, type Shadow, type View } from "./render";
import { BALL_R, DT, RIM_Y, judge, plan, seeded, spot, step, type Ball, type Grade, type Hit } from "./sim";

/** com'è andato un tiro */
export interface ShotInfo {
  /** indice della distanza e dell'angolo in game-config.json */
  d: number;
  a: number;
  grade: Grade;
  made: boolean;
  /** partito mentre il fuoco era acceso */
  hot: boolean;
  /** millisecondi tenuti premuti */
  held: number;
  /** canestri di fila e perfetti di fila, compreso questo */
  streak: number;
  perfects: number;
}
export interface MeterView {
  /** 0…1 lungo la guida */
  u: number;
  x: number;
  y: number;
  /** null = sta ancora salendo */
  grade: Grade | null;
  show: boolean;
  /** di quanto sono spostate le zone (0…1 della guida) */
  shift: number;
  /** 0 = il pallone della guida non si vede (la luce della sera) */
  light: number;
}
export interface GameEvents {
  /** appena il pallone lascia le mani: il giudizio si sa già */
  shot(grade: Grade, s: Pick<ShotInfo, "d" | "a" | "held">): void;
  /** quando il pallone entra, o non può più entrare */
  result(s: ShotInfo): void;
  /** chi tira è al suo posto con il pallone in mano */
  ready(): void;
  meter(m: MeterView): void;
  /** fuoco: quanto resta, 0…1 */
  fire(left: number): void;
  /** le finestre di questo tiro (cambiano con distanza, miglioramenti e campetto) */
  windows(d: Distance): void;
}
/** gioco = alle spalle di chi tira; mostra = gira piano attorno, per i menu; campetto = guarda canestro e tribune */
export type Camera = "gioco" | "mostra" | "campetto" | "scarpe";

/** in salto: quanto dura metà volo e quanto si alza */
const RISE = 0.32;
const HOP = 0.5;
/** la guida si disegna un filo avanti: compensa il tempo che lo schermo ci mette a mostrarla */
const LEAD = 0.018;

const HOLD: V3 = [0.25, 1.12, -0.31];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const mix3 = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const ease = (dt: number, k: number) => 1 - Math.exp(-dt * k);

interface Shot {
  info: Omit<ShotInfo, "streak" | "perfects" | "made">;
  b: Ball;
  spin: M3;
  grade: Grade;
  hot: boolean;
  goal: boolean;
  arrives: number;
  drops: number | null;
  /** secondi da quando si sa com'è andata */
  settled: number | null;
  spare: number;
  /** ultimo pezzetto di moto, per disegnarlo fra un passo e l'altro */
  from: V3;
}
type Mode = "idle" | "hold" | "after" | "walk";

export class Game {
  private readonly net = new Net();
  private readonly render: Renderer;
  readonly sound = new Sound();
  private readonly haptic = new Haptic();
  private raf = 0;
  private last = 0;
  private slowFrames = 0;
  private frames = 0;
  private readonly rand = seeded((Date.now() ^ 0x5bd1e995) >>> 0);

  private mode: Mode = "idle";
  private rules: Rules = { distances: DISTANCES, ready: READY, fire: CONFIG.fuoco.secondi, wind: 0, sway: 0, dark: null };
  private camera3: Camera = "mostra";
  private open = false;
  private fireOn = true;
  private look: Look = { ball: [[0.62, 0.185, 0.035], [0.018, 0.014, 0.012]], shoes: null, head: "niente" };
  private shirt: 0 | 1 = 0;
  private spotD = 1;
  private spotA = 0;
  /** dove andare appena si può */
  private wanted: { d: number; a: number } | null = null;
  private told = true;
  /** di quanto è spostato il momento giusto in questo tiro, in secondi */
  private wind = 0;
  private swayFrom = 0;
  /** il tiro del computer: quando lascerà */
  private robot: number | null = null;
  private cheer = 0;
  private party = { t: 9, dur: 1.5, move: "pugno" };
  private orbit = 1;
  private tour = 0;
  private low = 0;
  private streak = 0;
  private perfects = 0;
  /** posizione di chi tira, in gradi e metri dal ferro */
  private angle = 0;
  private far: number;
  private walk = { t: 0, dur: 1, a0: 0, a1: 0, f0: 0, f1: 0 };
  private pressedAt = 0;
  /** secondi dall'inizio del tiro (continua a scorrere dopo il rilascio, finché atterra) */
  private motion = 9;
  private after = 9;
  private waiting = false;
  private pose = { ball: [...HOLD] as V3, right: [0.3, 1, -0.22] as V3, left: [0.08, 1.05, -0.28] as V3, crouch: 0, lean: 0 };
  private phase = 0;
  private spinHeld: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  private shots: Shot[] = [];
  private flames: Flame[] = [];
  private fireUntil = 0;
  private fire = 0;
  private clock = 0;
  private slow = 1;
  private follow = 0;
  private push = 0;
  /** quanto si alza lo sguardo per seguire il pallone */
  private lift = 0;
  private meterAt: [number, number] = [0, 0];
  private meterState: { u: number; grade: Grade | null; hide: number; shift: number } = { u: 0, grade: null, hide: 0, shift: 0 };

  static create(canvas: HTMLCanvasElement, on: GameEvents, calm: boolean): Game | null {
    const net = new Net();
    const render = Renderer.create(canvas, net);
    return render ? new Game(render, on, calm) : null;
  }
  private constructor(
    render: Renderer,
    private readonly on: GameEvents,
    /** chi ha chiesto meno movimento: telecamera ferma e niente rallentatore */
    private readonly calm: boolean,
  ) {
    this.render = render;
    this.far = this.distance.metri;
  }

  private get distance(): Distance {
    return this.rules.distances[this.spotD];
  }

  // ---------------------------------------------------------------- preparare la scena
  dress(who: 0 | 1, back: HTMLCanvasElement) {
    this.render.dress(who, back);
  }
  async front(art: HTMLCanvasElement) {
    this.render.front(art);
    await this.render.loaded;
  }
  wear(look: Look) {
    this.look = look;
  }
  who(shirt: 0 | 1) {
    this.shirt = shirt;
  }
  async scenery(place: PlaceId, court: CourtLevels = NO_COURT) {
    await this.render.scenery(place, court);
    this.net.style(court.retina);
  }
  play(rules: Rules) {
    this.rules = rules;
    this.on.windows(this.distance);
  }
  /** accetta i tiri oppure no (menu, fine partita, turno dell'altro) */
  accept(on: boolean, fire = this.fireOn) {
    this.open = on;
    this.fireOn = fire;
    if (!on && this.robot === null) this.cancel();
  }
  view(c: Camera) {
    this.camera3 = c;
  }
  /** si riparte da zero: niente fuoco, niente serie */
  reset() {
    this.streak = this.perfects = 0;
    this.fireUntil = 0;
    this.wanted = null;
  }
  get busy() {
    return this.mode !== "idle" || this.shots.some((s) => s.settled === null);
  }
  celebrate(move: string, dur = 1.5) {
    this.party = { t: 0, dur, move };
    this.cheer = Math.max(this.cheer, 1);
  }
  start() {
    cancelAnimationFrame(this.raf);
    this.last = 0;
    this.raf = requestAnimationFrame(this.frame);
  }
  stop() {
    cancelAnimationFrame(this.raf);
    this.cancel();
  }
  destroy() {
    this.stop();
    this.sound.close();
    this.haptic.close();
    this.render.destroy();
  }

  // ---------------------------------------------------------------- comandi
  /** Vai lì: subito se si può, se no appena finito il tiro. */
  goTo(d: number, a: number) {
    this.wanted = { d, a };
    this.told = false;
  }
  get spot() {
    return this.wanted ?? { d: this.spotD, a: this.spotA };
  }
  /** Il tiro lo fa il computer, tenendo premuto così a lungo (secondi). */
  auto(held: number) {
    this.robot = held;
    this.begin(performance.now());
  }
  press(at: number) {
    this.sound.wake();
    if (!this.open || this.robot !== null) return;
    if (this.mode === "idle" && !this.wanted) this.begin(at);
    else this.waiting = true;
  }
  release(at: number) {
    this.waiting = false;
    if (this.mode !== "hold" || this.robot !== null) return;
    this.shoot((at - this.pressedAt) / 1000);
  }
  /** il dito è uscito, è arrivata una telefonata: il pallone resta in mano */
  cancel() {
    this.waiting = false;
    if (this.mode !== "hold") return;
    this.mode = "idle";
    this.motion = 9;
    this.meterState.hide = 0;
  }

  private begin(at: number) {
    this.mode = "hold";
    this.waiting = false;
    this.pressedAt = at;
    this.party.t = 9;
    const { wind } = this.rules;
    // il vento non soffia mai piano: o prima o dopo, mai in mezzo
    this.wind = wind ? (this.rand() < 0.5 ? -1 : 1) * wind * (0.35 + 0.65 * this.rand()) : 0;
    this.swayFrom = this.rand() * 6.28;
    this.meterState = { u: 0, grade: null, hide: 1, shift: 0 };
    this.sound.shoe();
  }
  private move(d: number, a: number) {
    this.spotD = d;
    this.spotA = a;
    const to = this.distance;
    const angle = to.angoli[a] ?? 0;
    const way = Math.hypot(to.metri - this.far, ((angle - this.angle) * Math.PI * this.far) / 180);
    this.on.windows(to);
    if (way < 0.05) return;
    this.walk = { t: 0, dur: 0.3 + 0.062 * way, a0: this.angle, a1: angle, f0: this.far, f1: to.metri };
    this.mode = "walk";
    this.meterState.hide = 0;
  }
  /** quanto è spostato adesso il momento giusto */
  private shiftAt(t: number) {
    return this.wind + (this.rules.sway ? this.rules.sway * Math.sin(this.swayFrom + t * 5.2) : 0);
  }

  private shoot(held: number) {
    const d = this.distance;
    const shift = this.shiftAt(held);
    const j = judge(held, d, shift);
    if (!j) return this.cancel();
    const { grade, error } = j;
    this.robot = null;
    this.mode = "after";
    this.after = 0;
    this.motion = held;
    this.told = false;
    this.meterState = { u: clamp(held / (d.tempo * METER)), grade, hide: 1, shift };
    const from = this.world(this.pose.ball, this.jump(held));
    const p = plan(from, grade, error, d, this.rand);
    const hot = this.onFire;
    this.shots.push({ info: { d: this.spotD, a: this.spotA, grade, hot, held: Math.round(held * 1000) }, b: p.ball, spin: this.spinHeld, grade, hot, goal: p.made, arrives: p.arrives, drops: p.drops, settled: null, spare: 0, from: [...from] });
    this.sound.release();
    this.haptic.tap(grade === "perfetto" ? [18, 30, 26] : grade === "buono" ? 12 : 6);
    this.on.shot(grade, { d: this.spotD, a: this.spotA, held: Math.round(held * 1000) });
  }
  private get onFire() {
    return this.clock < this.fireUntil;
  }

  private settle(s: Shot, made: boolean) {
    if (s.settled !== null) return;
    s.settled = 0;
    this.streak = made ? this.streak + 1 : 0;
    this.perfects = s.grade === "perfetto" ? this.perfects + 1 : 0;
    if (made) this.cheer = Math.max(this.cheer, s.grade === "perfetto" ? 0.9 : 0.55);
    const info: ShotInfo = { ...s.info, made, streak: this.streak, perfects: this.perfects };
    if (this.fireOn && this.perfects >= CONFIG.fuoco.perfettiDiFila && !this.onFire) {
      this.perfects = 0;
      this.fireUntil = this.clock + this.rules.fire;
      this.cheer = 1.4;
      this.sound.fire();
      this.burst([0, RIM_Y - 0.25, 0], 46);
    }
    this.on.result(info);
  }

  // ---------------------------------------------------------------- corpo
  private get place(): V3 {
    return spot({ ...this.distance, metri: this.far }, this.angle);
  }
  /** da "rispetto ai piedi di chi tira" a "nella palestra" */
  private world(l: V3, up: number): V3 {
    const a = (this.angle * Math.PI) / 180;
    const p = this.place;
    return [p[0] + Math.cos(a) * l[0] + Math.sin(a) * l[2], l[1] + up, p[2] - Math.sin(a) * l[0] + Math.cos(a) * l[2]];
  }
  /** altezza del salto: il punto più alto è il momento giusto per lasciare */
  private jump(t: number) {
    const u = (t - this.distance.tempo) / RISE;
    return Math.abs(u) < 1 ? HOP * (1 - u * u) : 0;
  }

  private body(dt: number): { pose: MannequinPose; ball: V3 | null; up: number } {
    const want = { ball: [...HOLD] as V3, right: null as V3 | null, left: null as V3 | null, crouch: 0.035 + 0.012 * Math.sin(this.clock * 2.6), lean: -3 };
    want.ball[1] += 0.012 * Math.sin(this.clock * 2.6);
    let up = 0;
    let ball = true;
    let quick = 16;
    const take = this.distance.tempo - RISE;
    const nextBall = this.rules.ready * 0.5;
    const shooting = this.mode === "hold" || (this.mode === "after" && this.motion < this.distance.tempo + RISE);
    if (shooting) up = this.jump(this.motion);
    if (this.mode === "hold") {
      const u = clamp(this.motion / take);
      const low: V3 = [0.15, 1.0, -0.35];
      const high: V3 = [0.05, 2.07, -0.2];
      want.ball = u < 0.42 ? mix3(HOLD, low, smooth(u / 0.42)) : mix3(low, high, smooth(clamp((u - 0.42) / 0.62)));
      want.crouch = 0.24 * Math.sin(Math.PI * clamp(u * 1.02)) ** 1.3 + 0.03 * clamp(up / HOP);
      want.lean = -8 * Math.sin(Math.PI * u) + 2.5 * clamp(up / HOP);
      quick = 34;
    } else if (this.mode === "after") {
      const f = this.after;
      if (f < 0.34) {
        // il polso accompagna il pallone, l'altra mano si apre
        want.right = [0.11, 2.04, -0.4];
        want.left = [-0.2, 1.9, -0.26];
        want.crouch = 0.02;
        want.lean = -2;
        quick = 30;
      } else want.crouch = 0.05 + 0.12 * Math.exp(-(((f - 0.42) / 0.09) ** 2));
      ball = f >= nextBall;
    }
    // esultanza: solo a pallone fermo, e finisce appena si preme
    let turn = 0;
    if (this.party.t < this.party.dur && this.mode !== "hold" && this.mode !== "walk") {
      const { t, dur, move } = this.party;
      const k = Math.min(1, t / 0.16, (dur - t) / 0.2);
      const beat = Math.sin(t * 17);
      ball = false;
      quick = 26;
      if (move === "gorilla") {
        want.right = [0.1 + 0.16 * Math.max(0, beat), 1.36, -0.24 - 0.12 * Math.max(0, beat)];
        want.left = [-0.1 - 0.16 * Math.max(0, -beat), 1.36, -0.24 - 0.12 * Math.max(0, -beat)];
        want.crouch = 0.12;
        want.lean = -10;
      } else if (move === "pistole") {
        want.right = [0.3, 1.74 + 0.03 * beat, -0.06];
        want.left = [-0.3, 1.74 - 0.03 * beat, -0.06];
        want.lean = 4;
      } else if (move === "elicottero") {
        want.right = [0.8, 1.52, 0];
        want.left = [-0.8, 1.52, 0];
        turn = 720 * smooth(t / dur);
        up = 0.28 * Math.sin(Math.PI * clamp(t / dur));
      } else {
        want.right = [0.3, 2.06 + 0.05 * beat, -0.12];
        want.left = [-0.3, 2.06 + 0.05 * beat, -0.12];
        up = 0.2 * Math.abs(Math.sin(t * 6.5)) * k;
      }
    }
    const b = want.ball;
    // la destra sotto e dietro, la sinistra di lato
    want.right ??= [b[0] + 0.05, b[1] - 0.15, b[2] + 0.1];
    want.left ??= [b[0] - 0.17, b[1] - 0.05, b[2] + 0.03];
    const k = ease(dt, quick);
    const c = this.pose;
    c.right = mix3(c.right, want.right, k);
    c.left = mix3(c.left, want.left, k);
    c.ball = this.mode === "after" ? [...HOLD] : mix3(c.ball, want.ball, k);
    c.crouch += (want.crouch - c.crouch) * k;
    c.lean += (want.lean - c.lean) * k;
    let held: V3 | null = ball ? c.ball : null;
    if (this.mode === "after" && ball) {
      // il passaggio che arriva da bordo campo
      const u = clamp((this.after - nextBall) / (this.rules.ready - nextBall));
      held = mix3([1.7, 0.75, 1.5], HOLD, u);
      held[1] += 0.5 * u * (1 - u);
      this.spinHeld = spun(this.spinHeld, [9, 0, 6], dt);
    }
    const going = this.mode === "walk" ? Math.sin(Math.PI * clamp(this.walk.t / this.walk.dur)) ** 0.5 : 0;
    return {
      up,
      ball: held,
      pose: { at: [0, up, 0], scale: 1, yaw: turn, crouch: c.crouch, lean: c.lean, walk: { phase: this.phase, size: going }, hands: [c.left, c.right], show: 1, air: clamp(up / 0.2) },
    };
  }

  // ---------------------------------------------------------------- fuoco
  private burst(p: V3, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      const s = 0.5 + Math.random() * 1.8;
      this.flames.push({ p: [p[0], p[1], p[2]], v: [Math.cos(a) * s, 0.4 + Math.random() * 2.2, Math.sin(a) * s], size: 0.12 + Math.random() * 0.2, age: 0, life: 0.45 + Math.random() * 0.5, seed: Math.random() });
    }
  }
  private emberFor = 0;
  private burn(p: V3, v: V3, dt: number, strong: number) {
    this.emberFor += dt * 95 * strong;
    while (this.emberFor > 1) {
      this.emberFor--;
      const r = () => (Math.random() - 0.5) * BALL_R * 1.5;
      this.flames.push({
        p: [p[0] + r(), p[1] + r() + 0.03, p[2] + r()],
        v: [v[0] * 0.18 + r() * 2, v[1] * 0.18 + 0.75 + Math.random() * 0.8, v[2] * 0.18 + r() * 2],
        size: 0.15 + Math.random() * 0.13,
        age: 0,
        life: 0.26 + Math.random() * 0.3,
        seed: Math.random(),
      });
    }
  }

  // ---------------------------------------------------------------- un fotogramma
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const real = this.last ? (now - this.last) / 1000 : 1 / 60;
    this.last = now;
    const dt = Math.min(0.05, real);
    this.watchSpeed(real);
    this.clock += dt;
    this.tick(now, dt);
  };
  /** se il telefono non sta dietro, meno pixel: la fluidità conta più del dettaglio */
  private watchSpeed(real: number) {
    if (real > 0.25) return;
    this.frames++;
    if (real > 0.0215) this.slowFrames++;
    if (this.frames >= 90) {
      if (this.slowFrames > 36) this.render.slower();
      this.frames = this.slowFrames = 0;
    }
  }

  private tick(now: number, dt: number) {
    // ---- chi tira
    if (this.mode === "hold") {
      this.motion = Math.max(0, (now - this.pressedAt) / 1000);
      const end = this.distance.tempo * METER;
      if (this.robot !== null && this.motion >= this.robot) this.shoot(this.robot);
      else if (this.motion >= end) this.shoot(end);
      else this.meterState.u = clamp((this.motion + LEAD) / end);
    } else if (this.mode === "after") {
      this.motion += dt;
      this.after += dt;
      if (this.after >= this.rules.ready) {
        this.mode = "idle";
        this.pose.ball = [...HOLD];
      }
    } else if (this.mode === "walk") {
      const w = this.walk;
      w.t += dt;
      const u = smooth(clamp(w.t / w.dur));
      this.angle = w.a0 + (w.a1 - w.a0) * u;
      this.far = w.f0 + (w.f1 - w.f0) * u;
      this.phase += dt * 15;
      if (w.t >= w.dur) this.mode = "idle";
    }
    if (this.mode === "idle") {
      if (this.wanted) {
        const { d, a } = this.wanted;
        this.wanted = null;
        this.move(d, a);
      } else if (this.waiting && this.open) this.begin(now);
      else if (!this.told) {
        this.told = true;
        this.on.ready();
      }
    }
    if (this.mode !== "hold" && this.meterState.hide > 0) this.meterState.hide -= dt / (this.meterState.grade ? 0.55 : 0.1);

    // ---- palloni in volo: con un perfetto il tempo rallenta mentre entra
    const star = this.shots.at(-1);
    const near = star && star.grade === "perfetto" && star.drops !== null && this.mode !== "hold" && star.b.t > star.drops - 0.17 && star.b.t < star.drops + 0.13;
    this.slow += ((near && !this.calm ? 0.27 : 1) - this.slow) * ease(dt, near ? 26 : 9);
    const flow = dt * this.slow;
    const hits: Hit[] = [];
    for (const s of this.shots) {
      s.spare += flow;
      while (s.spare >= DT) {
        s.spare -= DT;
        s.from = [...s.b.p];
        hits.length = 0;
        step(s.b, hits);
        for (const h of hits) this.hit(s, h);
      }
      s.spin = spun(s.spin, s.b.w, flow);
      if (s.settled !== null) s.settled += dt;
      else if (!s.goal && s.b.t > s.arrives + 0.18) this.settle(s, false);
      if (s.hot && s.b.t < s.arrives + 0.5) this.burn(s.b.p, s.b.v, flow, 1);
    }
    this.shots = this.shots.filter((s) => s.b.t < 5);
    this.net.step(flow, this.shots.filter((s) => s.b.p[1] > 2).map((s) => s.b.p));

    // ---- fuoco
    this.fire += ((this.onFire ? 1 : 0) - this.fire) * ease(dt, 4);
    this.on.fire(this.onFire ? (this.fireUntil - this.clock) / this.rules.fire : 0);
    this.party.t += dt;
    this.cheer = Math.max(0, this.cheer - dt * 0.75);

    const { pose, ball, up } = this.body(dt);
    const place = this.place;
    const inHand = ball && this.world(ball, up);
    if (inHand && this.onFire) this.burn(inHand, [0, 0, 0], dt, 0.55);
    for (const f of this.flames) {
      f.age += flow;
      for (let k = 0; k < 3; k++) f.p[k] += f.v[k] * flow;
      f.v[0] *= 1 - 2.5 * flow;
      f.v[2] *= 1 - 2.5 * flow;
    }
    this.flames = this.flames.filter((f) => f.age < f.life).slice(-180);

    // ---- cosa si vede
    const draws: BallDraw[] = this.shots.map((s) => {
      const u = s.spare / DT;
      return { p: mix3(s.from, s.b.p, u), spin: s.spin, a: clamp((5 - s.b.t) / 0.5), hot: s.hot };
    });
    if (inHand) draws.push({ p: inHand, spin: this.spinHeld, a: 1, hot: this.onFire });
    const shadows: Shadow[] = [
      { x: 0, z: -2.3, r: 0.62, a: 0.6 },
      { x: place[0], z: place[2], r: 0.4 + up * 0.25, a: 0.62 * (1 - up * 0.75) },
      ...draws.map((b) => ({ x: b.p[0], z: b.p[2], r: 0.13 + b.p[1] * 0.11, a: (0.62 * b.a) / (1 + b.p[1] * 1.1) })),
    ];
    const lit = draws.findLast((b) => b.hot && b.a > 0.5);
    const view = this.camera(dt, place, star);
    this.render.draw({
      view,
      who: { at: place, yaw: this.angle, pose, shirt: this.shirt },
      look: this.look,
      balls: draws,
      net: this.net,
      shadows,
      flames: this.flames,
      fire: this.fire,
      glow: [lit?.p ?? [0, 0, 0], lit ? this.fire / (1 + lit.p[1] * 0.5) : 0],
      clock: this.clock,
      cheer: Math.min(1, this.cheer),
    });

    // la guida sta ferma accanto a chi tira, anche mentre salta e dopo che ha lasciato il pallone
    if (this.mode === "hold" || this.mode === "idle") this.meterAt = this.render.screen(this.world([0.36, 1.42, 0], 0));
    const [x, y] = this.meterAt;
    const full = this.distance.tempo * METER;
    const shift = this.meterState.grade ? this.meterState.shift : this.shiftAt(this.motion);
    const { dark } = this.rules;
    const light = dark === null || this.meterState.grade ? 1 : 1 - clamp((this.meterState.u - dark) / 0.08);
    this.on.meter({ u: this.meterState.u, grade: this.meterState.grade, show: this.meterState.hide > 0 && this.robot === null, x, y, shift: shift / full, light });
  }

  private hit(s: Shot, h: Hit) {
    if (h.what === "ferro") {
      this.sound.rim(h.speed);
      this.net.kick(h.speed * 0.35, h.speed * 0.25 * (s.b.p[0] > 0 ? 1 : -1));
    } else if (h.what === "tabellone") this.sound.board(h.speed);
    else if (h.what === "pavimento" || h.what === "muro") this.sound.floor(h.speed);
    else if (h.what === "dentro") {
      this.sound.net(s.grade === "perfetto");
      if (s.hot) this.burst([0, RIM_Y - 0.3, 0], 26);
      this.settle(s, true);
    } else this.net.kick(s.grade === "perfetto" ? 4.6 : 2.8);
  }

  /** Alle spalle di chi tira; quando il pallone parte lo accompagna verso il canestro. */
  private camera(dt: number, place: V3, star: Shot | undefined): View {
    const watch = !this.calm && star && this.mode !== "hold" && this.mode !== "walk" && star.b.t > 0.1 && (star.settled === null || star.settled < 0.55);
    // avanza insieme al pallone e arriva quando arriva lui: così non lo perde mai di vista
    const goal = watch ? clamp((star.b.t - 0.08) / Math.max(0.3, star.arrives - 0.12)) ** 1.25 : 0;
    this.follow += (goal - this.follow) * ease(dt, watch ? 11 : 8);
    this.push += ((this.mode === "hold" ? 1 : 0) - this.push) * ease(dt, 5);
    const d = this.far;
    const f: V3 = [-place[0] / d, 0, -place[2] / d];
    const r: V3 = [-f[2], 0, f[0]];
    const from = (back: number, side: number, y: number): V3 => [-f[0] * back + r[0] * side, y, -f[2] * back + r[2] * side];
    const tall = this.render.aspect < 0.8;
    this.orbit += ((this.camera3 === "gioco" ? 0 : 1) - this.orbit) * ease(dt, 3.2);
    this.low += ((this.camera3 === "scarpe" ? 1 : 0) - this.low) * ease(dt, 4);
    this.tour += ((this.camera3 === "campetto" ? 1 : 0) - this.tour) * ease(dt, 3.2);
    const u = smooth(clamp(this.follow));
    const home = from(d + (tall ? 4.1 : 4.6), tall ? 0.72 : 1.05, 1.95);
    const close = from(3.1 + d * 0.27, 0.6, 2.15);
    const blend = (a: number, b: number) => a + (b - a) * u;
    const eye = mix3(home, close, u);
    const look = mix3([0, 2.15, 0], [0, 2.75, 0], u);
    const fov = ((blend(tall ? 62 : 48, tall ? 54 : 42) - this.push * 2.5 * (1 - u)) * Math.PI) / 180;
    const sy = 0.12;
    // il pallone sale più dell'inquadratura: si alza lo sguardo quanto basta per tenerlo sotto il segnapunti
    let lift = 0;
    if (watch && star.settled === null) {
      const p = star.b.p;
      const far = Math.max(0.8, (p[0] - eye[0]) * f[0] + (p[2] - eye[2]) * f[2]);
      const top = Math.tan(fov / 2) * (0.62 - sy);
      const level = (look[1] - eye[1]) / Math.hypot(look[0] - eye[0], look[2] - eye[2]);
      lift = clamp((p[1] - eye[1]) / far - level - top, 0, 0.7);
    }
    this.lift += (lift - this.lift) * ease(dt, 9);
    look[1] += this.lift * Math.hypot(look[0] - eye[0], look[2] - eye[2]);
    const shot = { eye, look, fov, sx: blend(tall ? 0.16 : 0.1, 0), sy };
    if (this.orbit < 0.004) return shot;
    // nei menu si guarda chi tira da vicino, girando piano; sta nella metà alta, sotto c'è il pannello
    const o = smooth(clamp(this.orbit));
    const w = ((this.angle + 24 * Math.sin(this.calm ? 0.4 : this.clock * 0.22)) * Math.PI) / 180;
    const back = tall ? 5.1 : 4.6;
    const t = smooth(clamp(this.tour));
    const v = 0.34 + 0.16 * Math.sin(this.calm ? 0 : this.clock * 0.2);
    const eye3: V3 = [Math.sin(v) * (tall ? 9.4 : 8), 2.1, Math.cos(v) * (tall ? 9.4 : 8)];
    const eyeA: V3 = [place[0] + Math.sin(w) * back, 1.75, place[2] + Math.cos(w) * back];
    const lookA: V3 = [place[0] - Math.sin(w) * 2, 1.62, place[2] - Math.cos(w) * 2];
    // le scarpe da vicino, un po' di lato
    const s = smooth(clamp(this.low));
    const q = w + 0.55;
    const eyeB: V3 = [place[0] + Math.sin(q) * 1.75, 0.62, place[2] + Math.cos(q) * 1.75];
    const lookB: V3 = [place[0], 0.2, place[2]];
    const eye2 = mix3(mix3(eyeA, eye3, t), eyeB, s);
    const look2 = mix3(mix3(lookA, [0, 2.35, -1], t), lookB, s);
    return { eye: mix3(eye, eye2, o), look: mix3(look, look2, o), fov: fov + ((tall ? 50 : 40) * (Math.PI / 180) - fov) * o, sx: shot.sx * (1 - o) - (tall ? 0 : 0.42 * o), sy: sy + ((tall ? 0.53 : 0.05) - sy) * o };
  }

  /** solo in sviluppo, per le prove automatiche */
  get debug() {
    return { mode: this.mode, distance: this.distance, streak: this.streak, shots: this.shots.length, fire: this.onFire, shift: this.shiftAt(this.motion) };
  }
}
