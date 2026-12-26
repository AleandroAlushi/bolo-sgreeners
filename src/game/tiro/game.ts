/**
 * Mette insieme tutto: chi tira, i palloni in volo, la telecamera, il fuoco. Un fotogramma alla volta.
 * I comandi sono due soli, press() e release(), con l'ora esatta del tocco: il giudizio non dipende
 * da quanti fotogrammi al secondo fa il telefono.
 */
import type { V3 } from "@/components/scene/gl";
import type { MannequinPose } from "@/components/scene/mannequin";
import { Haptic, Sound } from "./audio";
import { CONFIG, DISTANCES, METER, type Distance } from "./config";
import { Net } from "./net";
import { Renderer, spun, type BallDraw, type Flame, type M3, type Shadow, type View } from "./render";
import { BALL_R, DT, RIM_Y, judge, plan, seeded, spot, step, type Ball, type Grade, type Hit } from "./sim";

export interface Hud {
  shots: number;
  made: number;
  /** canestri di fila e perfetti di fila (per il fuoco) */
  streak: number;
  hot: number;
  onFire: boolean;
}
export interface MeterView {
  /** 0…1 lungo la guida */
  u: number;
  x: number;
  y: number;
  /** null = sta ancora salendo */
  grade: Grade | null;
  show: boolean;
}
export interface GameEvents {
  hud(h: Hud): void;
  shot(grade: Grade): void;
  result(made: boolean, grade: Grade): void;
  distance(d: Distance): void;
  meter(m: MeterView): void;
  fire(left: number): void;
}

/** in salto: quanto dura metà volo e quanto si alza */
const RISE = 0.32;
const HOP = 0.5;
/** dopo il tiro: quando arriva il pallone nuovo e quando si può tirare ancora */
const NEXT_BALL = 0.24;
const READY = 0.46;
/** la guida si disegna un filo avanti: compensa il tempo che lo schermo ci mette a mostrarla */
const LEAD = 0.018;

const HOLD: V3 = [0.25, 1.12, -0.31];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const mix3 = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const ease = (dt: number, k: number) => 1 - Math.exp(-dt * k);

interface Shot {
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
  private distance: Distance;
  private angleAt = 0;
  /** posizione di chi tira, in gradi e metri dal ferro */
  private angle = 0;
  private far: number;
  private walk = { t: 0, dur: 1, a0: 0, a1: 0, f0: 0, f1: 0 };
  private pressedAt = 0;
  /** secondi dall'inizio del tiro (continua a scorrere dopo il rilascio, finché atterra) */
  private motion = 9;
  private after = 9;
  private waiting = false;
  private wantMove = false;
  private madeHere = 0;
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
  private hud: Hud = { shots: 0, made: 0, streak: 0, hot: 0, onFire: false };
  private meterState: { u: number; grade: Grade | null; hide: number } = { u: 0, grade: null, hide: 0 };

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
    this.distance = DISTANCES[1];
    this.far = this.distance.metri;
  }

  async dress(back: HTMLCanvasElement, front: HTMLCanvasElement) {
    this.render.dress(back, front);
    await this.render.loaded;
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
  go(d: Distance) {
    if (d === this.distance) return;
    this.distance = d;
    this.angleAt = 0;
    this.madeHere = 0;
    this.wantMove = false;
    this.on.distance(d);
    if (this.mode === "hold") this.cancel();
    this.move(0);
  }
  press(at: number) {
    this.sound.wake();
    if (this.mode === "idle") this.begin(at);
    else this.waiting = true;
  }
  release(at: number) {
    this.waiting = false;
    if (this.mode !== "hold") return;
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
    this.meterState = { u: 0, grade: null, hide: 1 };
    this.sound.shoe();
  }
  private move(angle: number) {
    this.walk = { t: 0, dur: 0.42 + 0.07 * Math.abs(this.distance.metri - this.far) + 0.004 * Math.abs(angle - this.angle) * (this.far / 5), a0: this.angle, a1: angle, f0: this.far, f1: this.distance.metri };
    this.mode = "walk";
    this.meterState.hide = 0;
  }

  private shoot(held: number) {
    const d = this.distance;
    const j = judge(held, d);
    if (!j) return this.cancel();
    this.mode = "after";
    this.after = 0;
    this.motion = held;
    this.meterState = { u: clamp(held / (d.tempo * METER)), grade: j.grade, hide: 1 };
    const from = this.world(this.pose.ball, this.jump(held));
    const p = plan(from, j.grade, j.error, d, this.rand);
    const hot = this.onFire;
    this.shots.push({ b: p.ball, spin: this.spinHeld, grade: j.grade, hot, goal: p.made, arrives: p.arrives, drops: p.drops, settled: null, spare: 0, from: [...from] });
    if (this.shots.length > 4) this.shots.shift();
    this.sound.release();
    this.haptic.tap(j.grade === "perfetto" ? [18, 30, 26] : j.grade === "buono" ? 12 : 6);
    this.on.shot(j.grade);
  }
  private get onFire() {
    return this.clock < this.fireUntil;
  }

  private settle(s: Shot, made: boolean) {
    if (s.settled !== null) return;
    s.settled = 0;
    const h = this.hud;
    h.shots++;
    if (made) {
      h.made++;
      h.streak++;
      if (++this.madeHere >= CONFIG.canestriPerSpostarsi) {
        this.madeHere = 0;
        this.wantMove = true;
      }
    } else h.streak = 0;
    h.hot = s.grade === "perfetto" ? h.hot + 1 : 0;
    if (h.hot >= CONFIG.fuoco.perfettiDiFila && !this.onFire) {
      h.hot = 0;
      this.fireUntil = this.clock + CONFIG.fuoco.secondi;
      this.sound.fire();
      this.burst([0, RIM_Y - 0.25, 0], 46);
    }
    h.onFire = this.onFire;
    this.on.result(made, s.grade);
    this.on.hud({ ...h });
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
      ball = f >= NEXT_BALL;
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
      const u = clamp((this.after - NEXT_BALL) / (READY - NEXT_BALL));
      held = mix3([1.7, 0.75, 1.5], HOLD, u);
      held[1] += 0.5 * u * (1 - u);
      this.spinHeld = spun(this.spinHeld, [9, 0, 6], dt);
    }
    const going = this.mode === "walk" ? Math.sin(Math.PI * clamp(this.walk.t / this.walk.dur)) ** 0.5 : 0;
    return {
      up,
      ball: held,
      pose: { at: [0, up, 0], scale: 1, yaw: 0, crouch: c.crouch, lean: c.lean, walk: { phase: this.phase, size: going }, hands: [c.left, c.right], show: 1, air: clamp(up / 0.2) },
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
      if (this.motion >= end) this.shoot(end);
      else this.meterState.u = clamp((this.motion + LEAD) / end);
    } else if (this.mode === "after") {
      this.motion += dt;
      this.after += dt;
      if (this.after >= READY) {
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
      if (this.wantMove) {
        this.wantMove = false;
        this.angleAt = (this.angleAt + 1) % this.distance.angoli.length;
        this.move(this.distance.angoli[this.angleAt]);
      } else if (this.waiting) this.begin(now);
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
    if (this.hud.onFire !== this.onFire) {
      this.hud.onFire = this.onFire;
      this.on.hud({ ...this.hud });
    }
    this.on.fire(this.onFire ? (this.fireUntil - this.clock) / CONFIG.fuoco.secondi : 0);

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
    this.render.draw(view, { at: place, yaw: this.angle, pose }, draws, this.net, shadows, this.flames, this.fire, [lit?.p ?? [0, 0, 0], lit ? this.fire / (1 + lit.p[1] * 0.5) : 0]);

    // la guida sta ferma accanto a chi tira, anche mentre salta e dopo che ha lasciato il pallone
    if (this.mode === "hold" || this.mode === "idle") this.meterAt = this.render.screen(this.world([0.36, 1.42, 0], 0));
    const [x, y] = this.meterAt;
    this.on.meter({ u: this.meterState.u, grade: this.meterState.grade, show: this.meterState.hide > 0, x, y });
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
    return { eye, look, fov, sx: blend(tall ? 0.16 : 0.1, 0), sy };
  }

  /** solo in sviluppo, per le prove automatiche */
  get debug() {
    return { mode: this.mode, distance: this.distance, hud: this.hud, shots: this.shots.length, fire: this.onFire };
  }
}
