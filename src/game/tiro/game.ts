/**
 * Mette insieme tutto: chi gioca, l'avversario, i palloni in volo, la telecamera, il fuoco.
 * Il comando è uno: il dito che scorre verso il canestro. Quanto sale è la forza, da che parte va è la mira.
 */
import type { V3 } from "@/components/scene/gl";
import { Haptic, Sound } from "./audio";
import { NO_COURT, type CourtLevels } from "./career";
import { CONFIG, DISTANCES, type Distance, type PlaceId } from "./config";
import type { HumanPose } from "./human";
import type { Side } from "./match";
import { RELEASE, blend, cheer, dribble, gather, run, shoot, smooth, stand, watch, type Move } from "./moves";
import { Net } from "./net";
import { Renderer, spun, type BallDraw, type Flame, type Look, type M3, type Shadow, type View } from "./render";
import { BALL_R, DT, RIM_Y, aim, seeded, spot, step, zoneOf, type Aim, type Ball, type Hit, type Swipe, type Zone } from "./sim";

/** com'è andato un tiro */
export interface ShotInfo {
  who: Side;
  made: boolean;
  perfect: boolean;
  bank: boolean;
  lucky: boolean;
  hot: boolean;
  bonus: number;
  zone: Zone;
  /** gradi di errore: + a destra */
  angle: number;
}
export interface MeterView {
  show: boolean;
  /** 0…1 della barra */
  force: number;
  zone: Zone | null;
  /** sta ancora scorrendo */
  live: boolean;
}
export interface GameEvents {
  /** il dito si è alzato: il pallone sta per partire */
  shot(who: Side, zone: Zone): void;
  /** quando il pallone entra, o non può più entrare */
  result(s: ShotInfo): void;
  /** pallone nuovo in mano: dice se è fortunato */
  ball(who: Side): boolean;
  meter(m: MeterView): void;
  distance(d: Distance): void;
  tick(dt: number): void;
}
/** gioco = alle spalle di chi tira; mostra = gli gira attorno, per i menu; campetto = guarda il canestro */
export type Camera = "gioco" | "mostra" | "campetto" | "scarpe" | "viso";
/** quanto è bravo l'avversario */
export interface Rival {
  ogni: number[];
  gradi: number;
  forza: number;
}

const HOLD = 0.5;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix3 = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const ease = (dt: number, k: number) => 1 - Math.exp(-dt * k);
const LEATHER: [V3, V3] = [[0.62, 0.185, 0.035], [0.018, 0.014, 0.012]];
const LUCKY: [V3, V3] = [[0.03, 0.2, 0.75], [0.7, 0.9, 1]];
const RIVAL_BALL: [V3, V3] = [[0.05, 0.22, 0.55], [0.85, 0.5, 0.05]];

type Mode = "idle" | "aim" | "shoot" | "run";
class Shooter {
  mode: Mode = "idle";
  /** secondi nel modo di adesso */
  t = 0;
  clock = Math.random() * 3;
  d = 1;
  a = 0;
  angle = 0;
  far = DISTANCES[1].metri;
  walk = { dur: 1, a0: 0, a1: 0, f0: 0, f1: 0, yaw: 0 };
  phase = 0;
  yaw = 0;
  /** angle: un posto fuori dalla lista (l'avversario si mette dove lo si vede) */
  wanted: { d: number; a: number; angle?: number } | null = null;
  swipe: Swipe = { force: 0, angle: 0 };
  thrown = false;
  /** ha il pallone in mano (dopo il tiro ne arriva un altro) */
  has = true;
  lucky = false;
  pose: HumanPose | null = null;
  ball: V3 = [0.46, 0.8, -0.2];
  spin: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  up = 0;
  /** l'avversario: fra quanto tira */
  wait = 2.5;
  hot = false;
  heat = 0;
  party: { t: number; dur: number; move: string } | null = null;
  constructor(readonly who: Side) {}
  get distance() {
    return DISTANCES[this.d];
  }
  get place(): V3 {
    return spot({ ...this.distance, metri: this.far }, this.angle);
  }
}
interface Flying {
  who: Side;
  info: Omit<ShotInfo, "made">;
  aim: Aim;
  b: Ball;
  spin: M3;
  settled: number | null;
  spare: number;
  from: V3;
}

export class Game {
  private readonly net = new Net();
  readonly sound = new Sound();
  private readonly haptic = new Haptic();
  private raf = 0;
  private last = 0;
  private frames = 0;
  private slowFrames = 0;
  private readonly rand = seeded((Date.now() ^ 0x5bd1e995) >>> 0);
  private readonly men: [Shooter, Shooter] = [new Shooter(0), new Shooter(1)];
  private looks: [Look, Look] = [0, 1].map(() => ({ ball: LEATHER, head: "niente", body: { skin: [0.62, 0.36, 0.24], hair: [0.05, 0.028, 0.015], shoe: [[0.8, 0.8, 0.78], [0.9, 0.9, 0.88]], away: false } })) as [Look, Look];
  private rival: Rival | null = null;
  private cam: Camera = "mostra";
  private open = false;
  private wide = 1;
  private bonus = 0;
  private flying: Flying[] = [];
  private flames: Flame[] = [];
  private fire = 0;
  private clock = 0;
  private slow = 1;
  private follow = 0;
  private lift = 0;
  private menu = 1;
  private tour = 0;
  private low = 0;
  private near = 0;
  private cheering = 0;
  /** up: da che parte stava il canestro quando si è appoggiato il dito */
  private finger: { x: number; y: number; at: number; top: number; tx: number; up: number } | null = null;
  private lastMeter = 0;

  static create(canvas: HTMLCanvasElement, on: GameEvents, calm: boolean): Game | null {
    const render = Renderer.create(canvas, new Net());
    return render ? new Game(render, on, calm) : null;
  }
  private constructor(
    private readonly render: Renderer,
    private readonly on: GameEvents,
    /** chi ha chiesto meno movimento: telecamera ferma e niente rallentatore */
    private readonly calm: boolean,
  ) {}

  // ---------------------------------------------------------------- preparare la scena
  dress(who: Side, back: HTMLCanvasElement, front: HTMLCanvasElement) {
    this.render.dress(who, back);
    this.render.front(who, front);
  }
  wear(who: Side, look: Look) {
    this.looks[who] = look;
  }
  get loaded() {
    return this.render.loaded;
  }
  async scenery(place: PlaceId, court: CourtLevels = NO_COURT) {
    await this.render.scenery(place, court);
    this.net.style(court.retina);
  }
  view(c: Camera) {
    this.cam = c;
  }
  /** accetta il dito oppure no */
  accept(on: boolean) {
    this.open = on;
    if (!on) this.cancel();
  }
  /** contro chi si gioca; null = da soli */
  against(r: Rival | null) {
    this.rival = r;
    this.men[1].wait = 2 + this.rand() * 1.5;
  }
  set board(bonus: number) {
    this.bonus = bonus;
  }
  heat(who: Side, heat: number, hot: boolean) {
    const m = this.men[who];
    if (hot && !m.hot) {
      this.sound.fire();
      this.burst([0, RIM_Y - 0.25, 0], 46);
      this.cheering = 1.4;
    }
    m.hot = hot;
    m.heat = heat;
  }
  goTo(who: Side, d: number, a: number, now = false, angle?: number) {
    const m = this.men[who];
    if (!now) return void (m.wanted = { d, a, angle });
    Object.assign(m, { d, a, far: DISTANCES[d].metri, angle: angle ?? DISTANCES[d].angoli[a], mode: "idle", t: 0, wanted: null, has: true, thrown: false, party: null, pose: null });
    if (who === 0) this.on.distance(m.distance);
  }
  spotOf(who: Side) {
    const m = this.men[who];
    return m.wanted ?? { d: m.d, a: m.a };
  }
  celebrate(who: Side, move: string, dur = 1.7) {
    this.men[who].party = { t: 0, dur, move };
    this.cheering = 1;
  }
  clear() {
    this.flying = [];
    this.men.forEach((m) => Object.assign(m, { hot: false, heat: 0, lucky: false, party: null, wanted: null }));
    this.bonus = 0;
  }
  get busy() {
    return this.men[0].mode === "shoot" || this.flying.some((s) => s.settled === null);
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

  // ---------------------------------------------------------------- il dito
  /** quanti pixel deve fare il dito per riempire la barra */
  private get bar() {
    return Math.min(430, window.innerHeight * CONFIG.gesto.altezza);
  }
  press(x: number, y: number, at: number) {
    this.sound.wake();
    const m = this.men[0];
    if (!this.open || m.mode !== "idle" || !m.has || m.wanted) return;
    this.finger = { x, y, at, top: y, tx: x, up: this.bearing() };
    m.mode = "aim";
    m.t = 0;
    this.sound.shoe();
  }
  drag(x: number, y: number) {
    const f = this.finger;
    if (!f) return;
    // conta il punto più alto raggiunto: tornare giù non toglie forza
    if (y < f.top) {
      f.top = y;
      f.tx = x;
    }
  }
  release() {
    const f = this.finger;
    const m = this.men[0];
    this.finger = null;
    if (!f || m.mode !== "aim") return;
    const force = clamp((f.y - f.top) / this.bar);
    if (force < 0.12) {
      m.mode = "idle";
      return;
    }
    const s: Swipe = { force, angle: (Math.atan2(f.tx - f.x, f.y - f.top) * 180) / Math.PI - f.up };
    this.throwBall(m, s);
    this.lastMeter = 1;
  }
  cancel() {
    this.finger = null;
    if (this.men[0].mode === "aim") this.men[0].mode = "idle";
  }
  /** da che parte sta il canestro sullo schermo, rispetto a chi tira: 0 = dritto in alto, + a destra */
  bearing() {
    const p = this.men[0].place;
    const [x0, y0] = this.render.screen([p[0], 1.5, p[2]]);
    const [x1, y1] = this.render.screen([0, RIM_Y, 0]);
    return (Math.atan2(x1 - x0, Math.max(40, y0 - y1)) * 180) / Math.PI;
  }
  private throwBall(m: Shooter, s: Swipe) {
    m.swipe = s;
    m.mode = "shoot";
    m.t = 0;
    m.thrown = false;
    const zone = zoneOf(s.force, m.distance, m.who ? 1 : this.wide);
    if (m.who === 0) this.haptic.tap(zone === "verde" ? 14 : 6);
    this.on.shot(m.who, zone);
  }

  // ---------------------------------------------------------------- un fotogramma
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const real = this.last ? (now - this.last) / 1000 : 1 / 60;
    this.last = now;
    // se il telefono non sta dietro, meno pixel: la fluidità conta più del dettaglio
    if (real < 0.25) {
      this.frames++;
      if (real > 0.0215) this.slowFrames++;
      if (this.frames >= 90) {
        if (this.slowFrames > 36) this.render.slower();
        this.frames = this.slowFrames = 0;
      }
    }
    this.tick(Math.min(0.05, real));
  };

  private world(m: Shooter, l: V3, up: number): V3 {
    const a = (m.yaw * Math.PI) / 180;
    const p = m.place;
    return [p[0] + Math.cos(a) * l[0] + Math.sin(a) * l[2], l[1] + up, p[2] - Math.sin(a) * l[0] + Math.cos(a) * l[2]];
  }

  private move(m: Shooter, dt: number): Move {
    m.t += dt;
    m.clock += dt;
    if (m.mode === "aim") {
      // un secondo e il tiro parte da solo
      const f = this.finger;
      if (f && m.t > 1.15) this.release();
      return gather(clamp(m.t / 0.16));
    }
    if (m.mode === "shoot") {
      const out = shoot(m.t);
      if (!m.thrown && m.t >= RELEASE) this.launch(m);
      // il pallone nuovo arriva quando si è tornati a terra
      if (m.t > 0.95) {
        m.mode = "idle";
        m.t = 0;
        m.has = true;
        m.lucky = this.on.ball(m.who);
      }
      return out;
    }
    if (m.mode === "run") {
      const w = m.walk;
      const u = clamp(m.t / w.dur);
      const e = smooth(u);
      m.angle = w.a0 + (w.a1 - w.a0) * e;
      m.far = w.f0 + (w.f1 - w.f0) * e;
      const size = Math.min(1, Math.sin(Math.PI * u) * 1.7);
      m.phase += dt * 13.5;
      if (u >= 1) {
        m.mode = "idle";
        m.t = 0;
      }
      return run(m.phase, size);
    }
    if (m.wanted && (m.who === 1 || !this.finger)) {
      const { d, a, angle } = m.wanted;
      m.wanted = null;
      const [a0, f0, p0] = [m.angle, m.far, m.place];
      m.d = d;
      m.a = a;
      const a1 = angle ?? m.distance.angoli[a];
      const f1 = m.distance.metri;
      const p1 = spot(m.distance, a1);
      const way = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
      if (m.who === 0) this.on.distance(m.distance);
      if (way > 0.05) {
        // si corre guardando dove si va, poi ci si gira verso il canestro
        const head = (Math.atan2(-(p1[0] - p0[0]), -(p1[2] - p0[2])) * 180) / Math.PI;
        m.walk = { dur: 0.32 + way * 0.115, a0, a1, f0, f1, yaw: head };
        m.mode = "run";
        m.t = 0;
      }
    }
    if (m.party) {
      m.party.t += dt;
      if (m.party.t < m.party.dur) {
        const c = cheer(m.party.move, m.party.t);
        m.yaw = m.angle + (this.cam === "gioco" ? 0 : 180) + c.spin;
        return { pose: c.pose, up: c.up, ball: null };
      }
      m.party = null;
    }
    if (this.cam !== "gioco") return stand(m.clock);
    return m.has ? dribble(m.clock) : { pose: watch(m.clock), ball: null, up: 0 };
  }

  private launch(m: Shooter) {
    m.thrown = true;
    m.has = false;
    const from = this.world(m, m.ball, m.up);
    const wide = m.who ? 1 : this.wide;
    const a = aim(from, m.distance, m.swipe, wide, this.rand);
    this.flying.push({
      who: m.who,
      info: { who: m.who, perfect: a.perfect, bank: a.bank, lucky: m.lucky, hot: m.hot, bonus: this.bonus, zone: a.zone, angle: m.swipe.angle },
      aim: a,
      b: a.ball,
      spin: m.spin,
      settled: null,
      spare: 0,
      from: [...from],
    });
    if (m.who === 0) this.sound.release();
  }

  private tick(dt: number) {
    this.clock += dt;
    this.on.tick(dt);
    // ---- l'avversario decide quando tirare
    const foe = this.men[1];
    if (this.rival && this.open && foe.mode === "idle" && !foe.wanted && (foe.wait -= dt) <= 0) {
      const r = this.rival;
      foe.wait = r.ogni[0] + (r.ogni[1] - r.ogni[0]) * this.rand() - 1.2;
      const bell = () => (this.rand() + this.rand() + this.rand() - 1.5) / 0.5;
      const bank = this.bonus && this.rand() < 0.45 ? CONFIG.gesto.viola.sopra : 0;
      this.throwBall(foe, { force: foe.distance.forza + bank + bell() * r.forza, angle: bell() * r.gradi });
    }

    // ---- palloni in volo: con un perfetto il tempo rallenta mentre entra
    const star = this.flying.findLast((s) => s.who === 0);
    const near = star && star.info.perfect && star.aim.drops !== null && star.b.t > star.aim.drops - 0.12 && star.b.t < star.aim.drops + 0.1;
    this.slow += ((near && !this.calm ? 0.34 : 1) - this.slow) * ease(dt, near ? 26 : 10);
    const flow = dt * this.slow;
    const hits: Hit[] = [];
    for (const s of this.flying) {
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
      else if (!s.aim.made && s.b.t > s.aim.arrives + 0.16) this.settle(s, false);
      if (s.info.hot && s.b.t < s.aim.arrives + 0.5) this.burn(s.b.p, s.b.v, flow, 1);
      else if (s.info.lucky && s.b.t < s.aim.arrives + 0.4) this.burn(s.b.p, s.b.v, flow, 0.5, true);
    }
    this.flying = this.flying.filter((s) => s.b.t < 4.5);
    this.net.step(flow, this.flying.filter((s) => s.b.p[1] > 2).map((s) => s.b.p));
    this.cheering = Math.max(0, this.cheering - dt * 0.75);
    this.fire += ((this.men[0].hot ? 1 : 0) - this.fire) * ease(dt, 4);

    // ---- corpi
    const draws: BallDraw[] = [];
    const shadows: Shadow[] = [{ x: 0, z: -2.3, r: 0.62, a: 0.6 }];
    const people = this.men.map((m) => {
      const v = this.move(m, dt);
      // nei menu si gira verso chi guarda, con il canestro alle spalle
      const front = this.cam === "gioco" || this.cam === "campetto" ? 0 : 180;
      const want = m.mode === "run" ? m.walk.yaw : m.party ? m.yaw : m.angle + front;
      const turn = ((want - m.yaw + 540) % 360) - 180;
      m.yaw += turn * ease(dt, m.mode === "run" ? 14 : 11);
      const quick = m.mode === "shoot" ? 40 : m.mode === "run" ? 26 : m.mode === "aim" ? 30 : 13;
      m.pose = m.pose ? blend(m.pose, v.pose, ease(dt, quick)) : v.pose;
      m.up += (v.up - m.up) * (m.mode === "shoot" ? 1 : ease(dt, 20));
      const place = m.place;
      if (v.ball) {
        // il pallone segue le mani; il palleggio è preciso, il resto ammorbidito
        m.ball = mix3(m.ball, v.ball, m.mode === "idle" && m.t > 0.25 ? 1 : ease(dt, m.mode === "shoot" ? 45 : 24));
        const at = this.world(m, m.ball, m.up);
        m.spin = spun(m.spin, m.mode === "idle" && this.cam === "gioco" ? [-5, 0, 2] : [0, 0, 0], dt);
        draws.push({ p: at, spin: m.spin, a: 1, hot: m.hot, look: this.leather(m.who, m.lucky) });
        if (m.hot) this.burn(at, [0, 0, 0], dt, 0.55);
        else if (m.lucky) this.burn(at, [0, 0, 0], dt, 0.3, true);
      }
      const show = m.who === 1 && (!this.rival || this.cam !== "gioco") && !m.party ? 0 : 1;
      if (show) shadows.push({ x: place[0], z: place[2], r: 0.42 + m.up * 0.25, a: 0.66 * (1 - m.up * 0.9) });
      else if (v.ball) draws.pop();
      return { at: [place[0], m.up, place[2]] as V3, yaw: m.yaw, pose: m.pose, shirt: m.who, look: this.looks[m.who], show };
    });
    for (const s of this.flying) draws.push({ p: mix3(s.from, s.b.p, s.spare / DT), spin: s.spin, a: clamp((4.5 - s.b.t) / 0.5), hot: s.info.hot, look: this.leather(s.who, s.info.lucky) });
    for (const b of draws) shadows.push({ x: b.p[0], z: b.p[2], r: 0.13 + b.p[1] * 0.11, a: (0.62 * b.a) / (1 + b.p[1] * 1.1) });

    for (const f of this.flames) {
      f.age += flow;
      for (let k = 0; k < 3; k++) f.p[k] += f.v[k] * flow;
      f.v[0] *= 1 - 2.5 * flow;
      f.v[2] *= 1 - 2.5 * flow;
    }
    this.flames = this.flames.filter((f) => f.age < f.life).slice(-180);

    const lit = draws.findLast((b) => b.hot && b.a > 0.5);
    this.render.draw({
      view: this.camera(dt, star),
      who: people,
      balls: draws,
      net: this.net,
      shadows,
      flames: this.flames,
      fire: this.fire,
      glow: [lit?.p ?? [0, 0, 0], lit ? this.fire / (1 + lit.p[1] * 0.5) : 0],
      clock: this.clock,
      cheer: Math.min(1, this.cheering),
      bonus: this.bonus,
    });

    // ---- la barra della forza
    const m = this.men[0];
    const live = m.mode === "aim" && !!this.finger;
    const force = live ? clamp((this.finger!.y - this.finger!.top) / this.bar) : m.swipe.force;
    if (!live) this.lastMeter = Math.max(0, this.lastMeter - dt / HOLD);
    this.on.meter({ show: this.open, force: live || this.lastMeter > 0 ? force : 0, zone: !live && this.lastMeter > 0 ? zoneOf(m.swipe.force, m.distance, this.wide) : null, live });
  }
  private leather(who: Side, lucky: boolean): [V3, V3] {
    return lucky ? LUCKY : who ? RIVAL_BALL : this.looks[0].ball;
  }

  private settle(s: Flying, made: boolean) {
    if (s.settled !== null) return;
    s.settled = 0;
    if (made) this.cheering = Math.max(this.cheering, s.who ? 0.3 : s.info.perfect ? 0.9 : 0.55);
    this.on.result({ ...s.info, made });
  }
  private hit(s: Flying, h: Hit) {
    const v = s.who ? 0.5 : 1;
    if (h.what === "ferro") {
      this.sound.rim(h.speed * v);
      this.net.kick(h.speed * 0.35, h.speed * 0.25 * (s.b.p[0] > 0 ? 1 : -1));
    } else if (h.what === "tabellone") this.sound.board(h.speed * v);
    else if (h.what === "pavimento" || h.what === "muro") this.sound.floor(h.speed * v);
    else if (h.what === "dentro") {
      this.sound.net(s.info.perfect);
      if (s.who === 0) this.haptic.tap(s.info.perfect ? [18, 30, 26] : 12);
      if (s.info.hot) this.burst([0, RIM_Y - 0.3, 0], 26);
      this.settle(s, true);
    } else this.net.kick(s.info.perfect ? 4.6 : 2.8);
  }

  // ---------------------------------------------------------------- fuoco
  private burst(p: V3, n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      const s = 0.5 + Math.random() * 1.8;
      this.flames.push({ p: [p[0], p[1], p[2]], v: [Math.cos(a) * s, 0.4 + Math.random() * 2.2, Math.sin(a) * s], size: 0.12 + Math.random() * 0.2, age: 0, life: 0.45 + Math.random() * 0.5, seed: Math.random() });
    }
  }
  private ember = 0;
  /** blue = la scia della palla fortunata */
  private burn(p: V3, v: V3, dt: number, strong: number, blue = false) {
    this.ember += dt * 95 * strong;
    while (this.ember > 1) {
      this.ember--;
      const r = () => (Math.random() - 0.5) * BALL_R * 1.5;
      this.flames.push({
        p: [p[0] + r(), p[1] + r() + 0.03, p[2] + r()],
        v: [v[0] * 0.18 + r() * 2, v[1] * 0.18 + 0.75 + Math.random() * 0.8, v[2] * 0.18 + r() * 2],
        size: (blue ? 0.1 : 0.15) + Math.random() * 0.13,
        age: 0,
        life: 0.26 + Math.random() * 0.3,
        seed: Math.random() + (blue ? 2 : 0),
      });
    }
  }

  /** Bassa alle spalle di chi tira, con il canestro sopra la testa; quando il pallone parte lo accompagna. */
  private camera(dt: number, star: Flying | undefined): View {
    const m = this.men[0];
    const playing = this.cam === "gioco";
    const seen = !this.calm && playing && star && m.mode !== "aim" && m.mode !== "run" && star.b.t > 0.06 && (star.settled === null || star.settled < 0.5);
    const goal = seen ? clamp((star.b.t - 0.06) / Math.max(0.3, star.aim.arrives - 0.1)) ** 1.2 : 0;
    this.follow += (goal - this.follow) * ease(dt, seen ? 11 : 9);
    this.menu += ((playing ? 0 : 1) - this.menu) * ease(dt, 3.4);
    this.tour += ((this.cam === "campetto" ? 1 : 0) - this.tour) * ease(dt, 3.2);
    this.low += ((this.cam === "scarpe" ? 1 : 0) - this.low) * ease(dt, 4);
    this.near += ((this.cam === "viso" ? 1 : 0) - this.near) * ease(dt, 4);
    const place = m.place;
    const d = m.far;
    const f: V3 = [-place[0] / d, 0, -place[2] / d];
    const r: V3 = [-f[2], 0, f[0]];
    const from = (back: number, side: number, y: number): V3 => [-f[0] * back + r[0] * side, y, -f[2] * back + r[2] * side];
    const tall = this.render.aspect < 0.8;
    const u = smooth(this.follow);
    // un filo di lato, a seconda di dove si è: la direzione del dito non è sempre la stessa
    const lean = Math.sin(m.angle * 0.11 + m.far) * 0.32;
    const home = from(d + (tall ? 2.95 : 3.4), lean + (tall ? 0.1 : 0.2), 2.22);
    const close = from(3 + d * 0.22, 0.35, 2.25);
    const eye = mix3(home, close, u);
    const look = mix3([0, 2.32, 0], [0, 2.8, 0], u);
    const deg = Math.PI / 180;
    const fov = (tall ? 56 : 46) * deg;
    const sy = 0.02 + 0.1 * u;
    let lift = 0;
    if (seen && star.settled === null) {
      const p = star.b.p;
      const far = Math.max(0.8, (p[0] - eye[0]) * f[0] + (p[2] - eye[2]) * f[2]);
      const top = Math.tan(fov / 2) * (0.6 - sy);
      const level = (look[1] - eye[1]) / Math.hypot(look[0] - eye[0], look[2] - eye[2]);
      lift = clamp((p[1] - eye[1]) / far - level - top, 0, 0.7);
    }
    this.lift += (lift - this.lift) * ease(dt, 9);
    look[1] += this.lift * Math.hypot(look[0] - eye[0], look[2] - eye[2]);
    const shot: View = { eye, look, fov, sx: 0, sy };
    if (this.menu < 0.004) return shot;
    // nei menu lo si guarda in faccia, girando piano; sta nella metà alta, sotto c'è il pannello
    const o = smooth(this.menu);
    const w = m.angle * deg + 0.22 + 0.36 * Math.sin(this.calm ? 0 : this.clock * 0.25);
    const orbit = (back: number, y: number): V3 => [place[0] + Math.sin(w) * back, y, place[2] + Math.cos(w) * back];
    const t = smooth(this.tour);
    const v = 0.34 + 0.16 * Math.sin(this.calm ? 0 : this.clock * 0.2);
    const away: V3 = [Math.sin(v) * (tall ? 9.4 : 8), 2.1, Math.cos(v) * (tall ? 9.4 : 8)];
    const [s, n] = [smooth(this.low), smooth(this.near)];
    const step = (a: V3, b: V3, c: V3, e: V3) => mix3(mix3(mix3(a, b, t), c, s), e, n);
    const eye2 = step(orbit(tall ? 5 : 4.4, 1.3), away, orbit(1.5, 0.5), orbit(1.5, 1.68));
    const look2 = step([place[0], 1.02, place[2]], [0, 2.35, -1], [place[0], 0.2, place[2]], [place[0], 1.62, place[2]]);
    return { eye: mix3(eye, eye2, o), look: mix3(look, look2, o), fov: fov + ((tall ? 50 : 40) * deg - fov) * o, sx: tall ? 0 : -0.42 * o, sy: sy + ((tall ? 0.3 : 0.05) - sy) * o };
  }

  /** solo in sviluppo, per le prove automatiche */
  get debug() {
    return { mode: this.men[0].mode, has: this.men[0].has, open: this.open, distance: this.men[0].distance, bar: this.bar };
  }
}
