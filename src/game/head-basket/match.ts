/**
 * La partita: regole, movimenti, tiri, schiacciate, stoppate, rubate, rimbalzi e punteggio.
 * Non disegna niente e non tocca la pagina: gira uguale nel browser e nelle prove automatiche.
 */
import { cpuIntent, type Level } from "./ai";
import {
  ARC,
  BALL_R,
  BODY_HALF,
  FLOOR,
  HIP_H,
  MATCH_TIME,
  PLAYER_GRAVITY,
  RIM_W,
  RIM_Y,
  SHOT_CLOCK,
  TORSO_H,
  W,
} from "./config";
import { hoop, insideRim, isThree, other, type Hoop, type Side } from "./court";
import { EventQueue } from "./events";
import { BallPhysics } from "./physics";
import { NO_INTENT, Player, type Fx, type Intent } from "./player";
import type { V } from "./pose";
import { chance, gauss } from "./random";
import type { CharDef } from "./roster";
import { AIM_Y, apexFor, shotSigma, solveArc } from "./shooting";
import { triggerSpecial, updateExtras, type Extra } from "./specials";

export type MatchState = "tipoff" | "play" | "score" | "over";

export interface Shot {
  side: Side;
  pts: 2 | 3;
  kind: "jump" | "layup" | "dunk";
  /** in volo verso il canestro: nessuno lo prende, si può solo stoppare */
  live: boolean;
  t: number;
  rim: boolean;
  board: boolean;
  /** masso, catapulta: travolge chi lo tocca */
  hard: boolean;
  sure: boolean;
}

export interface MatchOptions {
  cpu: [boolean, boolean];
  /** bravura del computer, per lato */
  level?: [Level, Level];
  time?: number;
}

const RUN = 440;
const JUMP = 990;
const DUNK_TIME = 0.34;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Match {
  players: [Player, Player];
  physics = new BallPhysics();
  events = new EventQueue();
  /** chi ha il pallone (−1: nessuno) */
  owner: Side | -1 = -1;
  shot: Shot | null = null;
  lastTouch: Side | -1 = -1;
  time: number;
  golden = false;
  state: MatchState = "tipoff";
  freeze = 0;
  /** chi rimette dopo il canestro */
  toward: Side = 0;
  extras: Extra[] = [];
  level: [Level, Level];
  /** rallentatore (schiacciate, stoppate): la partita va più piano per un attimo */
  slowmo = 0;
  /** tempo totale di gioco (s) */
  clock = 0;
  private stuckT = 0;
  /** registro dei tiri (per le prove di equilibrio) */
  shotLog: { side: Side; kind: string; dist: number; contest: number; sigma: number; made: boolean; blocked: boolean }[] = [];

  constructor(a: CharDef, b: CharDef, opts: MatchOptions) {
    this.players = [new Player(a, 0, opts.cpu[0]), new Player(b, 1, opts.cpu[1])];
    this.level = opts.level ?? [1, 1];
    this.time = opts.time ?? MATCH_TIME;
    this.kickoff(-1);
  }

  opp(p: Player) {
    return this.players[other(p.side)];
  }
  /** il canestro che attacca il giocatore */
  attackHoop(p: Player): Hoop {
    const s = other(p.side);
    return hoop(s, this.physics.rimWidthOf(s));
  }
  hasBall(p: Player) {
    return this.owner === p.side;
  }

  /** inizio partita (palla a due) o rimessa dopo un canestro */
  kickoff(owner: Side | -1) {
    const [a, b] = this.players;
    a.reset(owner === -1 ? 380 : owner === 0 ? 260 : 470);
    b.reset(owner === -1 ? W - 380 : owner === 1 ? W - 260 : W - 470);
    this.extras = [];
    this.shot = null;
    this.physics.setShield(0, false);
    this.physics.setShield(1, false);
    this.physics.setRimWidth(0, RIM_W);
    this.physics.setRimWidth(1, RIM_W);
    if (owner === -1) {
      this.owner = -1;
      this.physics.release(W / 2, 200, 0, -260, 0);
    } else {
      this.give(this.players[owner]);
    }
    for (const p of this.players) this.syncColliders(p, true);
    this.state = "tipoff";
    this.freeze = 0.8;
  }

  /** un passo di gioco. `inputs[i]` null = lo controlla il computer */
  update(dt: number, inputs: [Intent | null, Intent | null]) {
    if (this.state === "over") return;
    if (this.slowmo > 0) {
      this.slowmo -= dt;
      dt *= 0.4;
    }
    this.clock += dt;

    if (this.state === "tipoff" || this.state === "score") {
      this.freeze -= dt;
      // durante la festa i giocatori finiscono il salto e il pallone cade dalla retina
      for (const p of this.players) this.movePlayer(p, NO_INTENT, dt);
      this.updateBall(dt, false);
      if (this.freeze <= 0) {
        if (this.state === "tipoff") this.state = "play";
        else if (this.golden || (this.time <= 0 && this.players[0].score !== this.players[1].score)) this.finish();
        else {
          if (this.time <= 0) {
            this.golden = true;
            this.events.banner("Golden basket", 1.5, "#f5a00f");
          }
          this.kickoff(this.toward);
          this.events.sound("whistle");
        }
      }
      return;
    }

    // tempo: un tiro già partito o una schiacciata si aspettano anche a tempo scaduto
    if (!this.golden) {
      this.time -= dt;
      if (this.time <= 0) {
        this.time = 0;
        const waiting = (this.shot && this.owner === -1 && (this.shot.live || this.shot.rim)) || this.players.some((p) => p.dunk || p.pending);
        if (!waiting) {
          this.events.sound("buzzer");
          if (this.players[0].score === this.players[1].score) {
            this.golden = true;
            this.events.banner("Golden basket", 1.6, "#f5a00f");
            this.kickoff(-1);
          } else this.finish();
          return;
        }
      }
    }

    this.players.forEach((p, i) => {
      const it = inputs[i] ?? cpuIntent(this, p, dt, this.level[i]);
      this.movePlayer(p, it, dt);
      p.meter = Math.min(1, p.meter + dt / 18);
    });
    this.bodies();
    updateExtras(this, dt);
    this.updateBall(dt, true);
  }

  // ------------------------------------------------------------------ movimento

  private movePlayer(p: Player, it: Intent, dt: number) {
    for (const k of Object.keys(p.fx) as Fx[]) {
      const v = (p.fx[k] ?? 0) - dt;
      if (v <= 0) delete p.fx[k];
      else p.fx[k] = v;
    }
    p.clock += dt;
    p.animT += dt;
    p.noPick = Math.max(0, p.noPick - dt);
    p.reachLock = Math.max(0, p.reachLock - dt);
    p.stepback = Math.max(0, p.stepback - dt);
    p.armed = Math.max(0, p.armed - dt);
    p.ramT = Math.max(0, p.ramT - dt);
    p.crouch = Math.max(0, p.crouch - dt * 4);
    if (p.cross > 0) {
      p.cross -= dt;
      if (p.cross <= 0) p.ballHand = p.ballHand === 1 ? -1 : 1;
    }
    const playing = this.state === "play";

    if (p.dunk) {
      this.updateDunk(p, dt);
      return;
    }

    let { left, right, jump, shoot, special } = it;
    let dash = it.dash;
    if (p.has("lag")) [left, right] = [right, left];
    if (p.disabled || !playing) {
      left = right = jump = shoot = special = false;
      dash = 0;
    }
    if (p.has("burn")) {
      shoot = false;
      if (p.grounded) jump = true;
    }

    const h = this.attackHoop(p);
    const toward: 1 | -1 = h.center > p.x ? 1 : -1;
    const mine = this.hasBall(p);

    let sp = RUN * p.stats.speed;
    if (p.has("slow")) sp *= 0.45;
    if (p.has("high")) sp *= 0.65;
    if (p.has("rush")) sp *= 1.8;
    else if (p.has("bike")) sp *= 1.75;
    else if (p.has("speed") || p.has("board")) sp *= 1.45;
    if (mine) sp *= 0.93;
    let target = ((right ? 1 : 0) - (left ? 1 : 0)) * sp;
    if (p.has("high")) target += Math.sin(p.clock * 4) * 190;

    // scatto con il doppio tocco: crossover col pallone, step-back all'indietro, scivolamento in difesa
    if (dash && p.grounded && p.cross <= 0 && !p.pending) this.dash(p, dash, toward);
    if (p.cross > 0) target = p.crossDir * sp * 1.85;

    // il pirata dentro l'arco va indietro fino alla linea da 3, poi tira
    if (p.pirateBack > 0) {
      p.pirateBack -= dt;
      target = -toward * sp * 1.9;
      if (!mine) p.pirateBack = 0;
      else if (isThree(p.x, h.side) && Math.abs(h.center - p.x) > ARC + 10) {
        p.pirateBack = 0;
        p.vx = 0;
        this.startJumpShot(p);
      } else if (p.pirateBack <= 0) this.startJumpShot(p);
    }

    const accel = p.grounded ? (p.has("slime") ? 2.2 : 16) : 5.5;
    p.vx += (target - p.vx) * Math.min(1, dt * accel);
    if (p.has("fall")) p.vx *= 1 - Math.min(1, dt * 5);

    // salto: tenendo premuto si salta di più
    if (jump && p.grounded && !p.pending) {
      p.vy = -JUMP * p.stats.jump * (p.has("burn") ? 0.5 : 1) * (p.has("slime") ? 0.72 : 1) * (p.has("slow") ? 0.75 : 1);
      p.grounded = false;
      p.jumpCut = false;
      this.events.sound("jump");
    } else if (!jump && !p.grounded && !p.jumpCut && !p.pending && p.vy < -350) {
      p.vy *= 0.55;
      p.jumpCut = true;
    } else if (jump && p.has("climb") && !p.grounded && p.y > RIM_Y + 150 && p.vy > -320) {
      p.vy = -470;
    }

    p.vy += PLAYER_GRAVITY * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y >= FLOOR) {
      if (!p.grounded) {
        p.crouch = Math.min(1, p.vy / 1300);
        if (p.anim === "shoot" || p.anim === "layup" || p.anim === "air" || p.anim === "block") p.setAnim("idle");
      }
      p.y = FLOOR;
      p.vy = 0;
      p.grounded = true;
      p.jumpCut = false;
    } else p.grounded = false;
    p.x = clamp(p.x, 50, W - 50);
    if (p.grounded) p.runPhase += (Math.abs(p.vx) * dt) / 17;

    // verso: col pallone guarda il canestro, in difesa guarda l'avversario
    const o = this.opp(p);
    if (p.cross > 0 || p.pirateBack > 0 || p.stepback > 0.45 || p.pending) p.dir = toward;
    else if (Math.abs(p.vx) > 60 && !(this.hasBall(o) && p.grounded)) p.dir = p.vx > 0 ? 1 : -1;
    else if (mine) p.dir = toward;
    else p.dir = o.x > p.x ? 1 : -1;

    // tiro in sospensione: si rilascia in cima al salto
    if (p.pending) {
      p.pending.t += dt;
      const dist = Math.abs(h.center - p.x);
      if (!mine) p.pending = null;
      else if (p.pending.kind === "jump" && (p.vy > -80 || p.pending.t > 0.5)) this.release(p, "jump", false);
      else if (p.pending.kind === "layup" && (p.vy > -420 || dist < 60 || p.pending.t > 0.42)) this.release(p, "layup", false);
    }

    if (shoot) this.action(p);
    if (special && p.meter >= 1) triggerSpecial(this, p);

    this.chooseAnim(p);
  }

  private chooseAnim(p: Player) {
    if (p.has("fall")) return p.setAnim("fall");
    if (p.has("bow")) return p.setAnim("bow");
    if (p.has("root") || p.has("zap")) return p.setAnim("stun");
    if (p.dunk) return p.setAnim("dunk");
    if (this.state === "score" && this.players[this.toward === 0 ? 1 : 0] === p && p.grounded) return p.setAnim("celebrate");
    const lock: Partial<Record<string, number>> = { shoot: 0.4, layup: 0.45, steal: 0.25, dunk: 0.25 };
    const l = lock[p.anim];
    if (l !== undefined && p.animT < l) return;
    if (p.cross > 0) return p.setAnim("cross");
    if (!p.grounded) return p.setAnim(this.hasBall(p) || p.pending ? "air" : "block");
    p.setAnim(Math.abs(p.vx) > 40 ? "run" : "idle");
  }

  private dash(p: Player, d: -1 | 1, toward: 1 | -1) {
    const mine = this.hasBall(p);
    p.cross = 0.28;
    p.crossDir = d;
    if (!mine) {
      p.cross = 0.2;
      return;
    }
    if (d !== toward) {
      // step-back: un passo indietro per prendersi spazio
      p.stepback = 0.8;
      p.vy = -300;
      p.grounded = false;
      p.cross = 0.22;
      this.events.sound("cross");
      return;
    }
    this.events.sound("cross");
    // crossover: se il difensore è vicino e sbilanciato, gli si "rompono le caviglie"
    const o = this.opp(p);
    const dx = o.x - p.x;
    if (o.grounded && !o.disabled && Math.abs(dx) < 120 && dx * d > -20) {
      const leaning = Math.abs(o.vx) < 60 || Math.sign(o.vx) === -d;
      const ch = (leaning ? 0.22 : 0.08) * (p.stats.speed / o.stats.defense);
      if (chance(ch)) {
        o.fx.fall = 0.85;
        o.vx = -d * 120;
        this.events.banner("Caviglie rotte!", 1.1, "#ff7a1a");
        this.events.sound("hit");
        p.meter = Math.min(1, p.meter + 0.15);
      }
    }
  }

  /** i corpi non si attraversano: chi ha il pallone si ferma sul difensore (sopra si può saltare) */
  private bodies() {
    const [a, b] = this.players;
    if (a.dunk || b.dunk) return;
    if (Math.abs(a.y - b.y) > 85) return;
    const dx = b.x - a.x;
    const min = BODY_HALF * 2;
    if (Math.abs(dx) >= min) return;
    const s = dx >= 0 ? 1 : -1;
    const over = min - Math.abs(dx);
    let ka = this.owner === a.side ? 1 : this.owner === b.side ? 0 : 0.5;
    if (a.has("rush") || a.has("bike")) ka = 0;
    if (b.has("rush") || b.has("bike")) ka = 1;
    a.x -= s * over * ka;
    b.x += s * over * (1 - ka);
    if (this.owner === a.side && a.vx * s > 0) a.vx *= 0.2;
    if (this.owner === b.side && b.vx * s < 0) b.vx *= 0.2;
    for (const p of this.players) p.x = clamp(p.x, 50, W - 50);
    for (const p of this.players) if (p.has("rush") || p.has("bike") || p.has("big")) this.ram(p, this.opp(p));
  }

  /** travolge l'avversario (carica, bici) */
  ram(p: Player, o: Player) {
    if (p.ramT > 0 || Math.abs(p.x - o.x) > 100 || Math.abs(p.y - o.y) > 100) return;
    if (p.has("big") && !(p.has("rush") || p.has("bike"))) return;
    p.ramT = 1;
    this.knock(o, p.dir, 820, 0.7);
  }

  /** colpisce un giocatore: perde palla e vola indietro */
  knock(o: Player, dir: 1 | -1, power: number, down: number) {
    this.drop(o, dir * 160, -460);
    o.vx = dir * power;
    o.vy = -520;
    o.grounded = false;
    o.fx.fall = down;
    o.pending = null;
    this.events.shake(0.3);
    this.events.burst(o.x, o.y - 90, "#ffffff", 14, 300);
    this.events.sound("hit");
  }

  // ------------------------------------------------------------------ azioni

  private action(p: Player) {
    const o = this.opp(p);
    if (this.hasBall(p)) {
      if (p.pending || p.dunk || p.pirateBack > 0) return;
      const h = this.attackHoop(p);
      const dist = Math.abs(h.center - p.x);
      const pirate = p.def.special === "triple";
      if (pirate && !(p.armed > 0) && p.grounded && !isThree(p.x, h.side)) {
        p.pirateBack = 0.9;
        return;
      }
      if (!p.grounded) {
        if (!pirate && this.canDunk(p, h)) this.startDunk(p);
        else this.release(p, "jump", true);
        return;
      }
      if (!pirate && dist < 180 && !(p.armed > 0)) {
        // terzo tempo: salto verso il ferro e appoggio
        const toward = h.center > p.x ? 1 : -1;
        p.vy = -JUMP * p.stats.jump * 0.95;
        p.vx = toward * Math.max(Math.abs(p.vx), 240);
        p.grounded = false;
        p.jumpCut = true;
        p.pending = { kind: "layup", t: 0 };
        p.setAnim("layup");
        this.events.sound("jump");
        return;
      }
      this.startJumpShot(p);
      return;
    }
    // senza pallone: la mano va a rubare
    if (p.reachLock > 0 || p.disabled) return;
    p.reachLock = 0.42;
    p.setAnim("steal");
    if (!this.hasBall(o) || o.dunk || o.has("carry") || o.cross > 0 || !o.grounded) return;
    const b = o.heldBall();
    const hand = p.x + p.dir * 64;
    const facing = (b.x - p.x) * p.dir > 0;
    if (!facing || Math.abs(b.x - hand) > 60 || b.y < p.y - 115) return;
    const low = b.y > FLOOR - 52;
    let ch = (low ? 0.4 : 0.18) * (p.stats.defense / o.stats.speed);
    if (p.has("rush")) ch *= 1.6;
    if (chance(Math.min(0.85, ch))) {
      this.drop(o, -p.dir * 190, -420);
      o.noPick = 0.75;
      p.noPick = 0;
      p.steals++;
      p.meter = Math.min(1, p.meter + 0.15);
      this.events.banner("Palla rubata!", 0.9);
      this.events.sound("steal");
    }
  }

  private startJumpShot(p: Player) {
    if (!p.grounded) return this.release(p, "jump", false);
    p.vy = -JUMP * p.stats.jump * 0.78;
    p.grounded = false;
    p.jumpCut = true;
    p.pending = { kind: "jump", t: 0 };
    p.setAnim("air");
    this.events.sound("jump");
  }

  canDunk(p: Player, h: Hoop) {
    const reach = p.y - (HIP_H + TORSO_H + 62);
    const dist = Math.abs(h.center - p.x);
    const toward = (h.center - p.x) * (p.vx || p.dir) >= -20;
    return dist < 135 && reach < RIM_Y + 45 && toward;
  }

  private startDunk(p: Player) {
    p.pending = null;
    p.dunk = { t: 0, x0: p.x, y0: p.y, style: Math.abs(p.vx) > 300 ? 1 : 0 };
    p.setAnim("dunk");
    this.events.push({ k: "slowmo", dur: 0.35 });
    this.slowmo = 0.3;
  }

  private updateDunk(p: Player, dt: number) {
    const d = p.dunk!;
    const h = this.attackHoop(p);
    const o = this.opp(p);
    d.t += dt;
    const k = Math.min(1, d.t / DUNK_TIME);
    const e = 1 - (1 - k) * (1 - k);
    p.dir = h.center > p.x ? 1 : -1;
    const ex = h.center + h.dir * 26;
    const ey = RIM_Y + 36 + HIP_H + TORSO_H;
    p.x = d.x0 + (ex - d.x0) * e;
    p.y = d.y0 + (ey - d.y0) * e - Math.sin(k * Math.PI) * 40;
    p.vx = p.vy = 0;
    p.grounded = false;
    // stoppata sulla schiacciata: il difensore in aria arriva con la mano sul pallone
    if (k < 0.7 && !o.grounded && !o.disabled && o.pose) {
      const b = p.heldBall();
      const hands = [o.pose.frontArm.end, o.pose.backArm.end];
      if (hands.some((q) => Math.hypot(q.x - b.x, q.y - b.y) < 62) || o.has("big") || o.has("shield")) {
        p.dunk = null;
        p.vx = -p.dir * 260;
        this.drop(p, -p.dir * 460, -320);
        p.noPick = 0.8;
        o.blocks++;
        o.meter = Math.min(1, o.meter + 0.2);
        this.blockFx(o);
        return;
      }
    }
    if (k >= 1) {
      const b = p.heldBall();
      p.dunk = null;
      p.fga++;
      this.owner = -1;
      this.shot = { side: p.side, pts: 2, kind: "dunk", live: true, t: 0, rim: false, board: false, hard: false, sure: true };
      // la schiacciata è fatta: il pallone attraversa tutti e due
      this.physics.ghost[p.side] = 0.4;
      this.physics.ghost[o.side] = 0.4;
      this.physics.release(h.center, Math.min(b.y, RIM_Y - BALL_R - 4), 0, 760, 0);
      p.vy = 120;
      p.vx = -h.dir * 40;
      p.dunks++;
      p.setAnim("dunk");
      this.events.sound("dunk");
      this.events.shake(0.55);
      this.events.push({ k: "net", side: h.side, power: 2 });
    }
  }

  private blockFx(o: Player) {
    this.events.banner("Stoppata!", 1, "#ff5a4d");
    this.events.sound("block");
    this.events.shake(0.25);
    this.events.push({ k: "slowmo", dur: 0.2 });
    this.slowmo = Math.max(this.slowmo, 0.18);
    this.events.burst(o.pose.frontArm.end.x, o.pose.frontArm.end.y, "#ffffff", 16, 360);
  }

  /** rilascio del tiro: traiettoria verso il ferro più un errore che dipende da tutto il contesto */
  private release(p: Player, kind: "jump" | "layup", manual: boolean) {
    const o = this.opp(p);
    const h = this.attackHoop(p);
    const b = p.heldBall();
    // sotto il ferro il pallone non può salire attraverso l'anello: parte dal lato del campo
    if (Math.abs(b.x - h.center) < 70 && b.y > RIM_Y - 30) b.x = h.center + h.dir * 70;
    const dist = Math.abs(h.center - p.x);
    const pirate = p.armed > 0 && p.def.special === "triple";
    const rock = p.armed > 0 && (p.def.special === "rock" || p.def.special === "catapult");
    const carry = p.has("carry");
    const three = kind !== "layup" && (isThree(p.x, h.side) || pirate);

    // difensore: vicino e davanti disturba, se salta in faccia ancora di più
    const dx = o.x - p.x;
    let contest = 0;
    if (Math.abs(dx) < 150 && !o.disabled && dx * p.dir > -25) {
      contest = (o.grounded ? 1 : 2) * clamp(1.35 - Math.abs(dx) / 140, 0.25, 1);
      if (!o.grounded && o.y > p.y + 70) contest *= 0.6;
    }
    if (p.stepback > 0) contest *= 0.45;
    const timing = kind === "layup" ? 0.3 : manual ? clamp(Math.abs(p.vy) / 650, 0, 1) : 0.34;
    let sigma = shotSigma({ dist, skill: p.stats.shot, contest, timing, drift: Math.abs(p.vx), layup: kind === "layup" });
    if (p.has("high")) sigma *= 1.8;
    const sure = rock || pirate || carry;
    if (sure) sigma = 0;
    const tx = h.center + gauss() * sigma;
    const apex = apexFor(dist, kind) + gauss() * sigma * 0.6;
    const plan = solveArc(b.x, b.y, tx, AIM_Y, apex);

    this.owner = -1;
    this.physics.release(b.x, b.y, plan.vx, plan.vy, kind === "layup" ? plan.spin * 0.4 : plan.spin);
    this.physics.ghost[p.side] = 0.3;
    if (sure) this.physics.ghost[o.side] = plan.time + 0.3;
    this.shot = { side: p.side, pts: three ? 3 : 2, kind, live: true, t: 0, rim: false, board: false, hard: rock, sure };
    this.shotLog.push({ side: p.side, kind, dist, contest, sigma, made: false, blocked: false });
    p.fga++;
    p.armed = 0;
    delete p.fx.carry;
    p.pending = null;
    p.noPick = 0.4;
    p.holdT = 0;
    p.setAnim(kind === "layup" ? "layup" : "shoot");
    this.events.sound("shot");
    if (manual && timing < 0.2 && contest < 1 && !sure) this.events.banner("Rilascio perfetto!", 0.7, "#5ed16a");
    else if (contest >= 1.2 && !sure) this.events.banner("Tiro contestato", 0.6, "#98a398");
  }

  /** dà il pallone a un giocatore */
  give(p: Player) {
    this.owner = p.side;
    this.shot = null;
    this.lastTouch = p.side;
    p.holdT = 0;
    p.ballHand = 1;
    p.cross = 0;
    const b = p.heldBall();
    this.physics.hold(b.x, b.y);
  }

  /** il giocatore perde il pallone, che parte con questa velocità */
  drop(p: Player, vx: number, vy: number) {
    if (!this.hasBall(p)) return;
    const b = p.heldBall();
    this.owner = -1;
    this.shot = null;
    this.physics.release(b.x, b.y, vx, vy, 0);
    this.physics.ghost[p.side] = 0.15;
    p.noPick = Math.max(p.noPick, 0.7);
    p.dunk = null;
    p.pending = null;
    p.pirateBack = 0;
  }

  // ------------------------------------------------------------------ pallone

  /** sagome dei giocatori nella fisica, alla posa attuale */
  private syncColliders(p: Player, teleport = false, dt = 1 / 120) {
    const mine = this.hasBall(p);
    const ball = mine ? p.heldBall() : null;
    const pose = p.updatePose(ball, mine && p.grounded && !p.dunk);
    const ph = this.physics;
    ph.moveCollider(p.side, "head", pose.head.x, pose.head.y, p.headR * 0.86, dt, teleport);
    ph.moveCollider(p.side, "front", pose.frontArm.end.x, pose.frontArm.end.y, 10, dt, teleport);
    ph.moveCollider(p.side, "back", pose.backArm.end.x, pose.backArm.end.y, 10, dt, teleport);
    ph.moveCollider(p.side, "body", (pose.hip.x + pose.neck.x) / 2, (pose.hip.y + pose.neck.y) / 2, 24, dt, teleport);
  }

  private updateBall(dt: number, playing: boolean) {
    for (const p of this.players) this.syncColliders(p, false, dt);

    if (this.owner !== -1) {
      const p = this.players[this.owner];
      const b = p.heldBall();
      this.physics.hold(b.x, b.y);
      this.physics.setAngle(this.physics.angle + (p.vx * dt) / BALL_R);
      if (playing && !p.dunk) {
        p.holdT += dt;
        if (p.holdT > SHOT_CLOCK) {
          const o = this.opp(p);
          p.noPick = 1.2;
          this.give(o);
          this.events.banner("8 secondi! Palla persa", 1.2, "#ff5a4d");
          this.events.sound("whistle");
        }
      }
      return;
    }

    // un tiro in volo passa sopra chi è a terra: si stoppa solo saltando
    const live = this.shot && this.shot.live ? this.shot : null;
    this.physics.handsOnly = [false, false];
    if (live) {
      // il proprio tiro non si tocca finché non arriva al ferro
      this.physics.ghost[live.side] = Math.max(this.physics.ghost[live.side], dt * 1.5);
      const d = this.players[other(live.side)];
      if (d.grounded || live.t < 0.09) this.physics.ghost[d.side] = Math.max(this.physics.ghost[d.side], dt * 1.5);
      this.physics.handsOnly[d.side] = true;
    }
    // pallone sopra il ferro (nel "cilindro"): nessuno lo tocca, come nel basket vero
    const pre = this.physics.pos;
    let cylinder = false;
    for (const side of [0, 1] as Side[]) {
      const h = hoop(side, this.physics.rimWidthOf(side));
      if (Math.abs(pre.x - h.center) < h.width / 2 + 14 && pre.y < RIM_Y + 4 && pre.y > RIM_Y - 140) cylinder = true;
    }
    if (cylinder) for (const s of [0, 1] as Side[]) this.physics.ghost[s] = Math.max(this.physics.ghost[s], dt * 1.5);
    const prev = this.physics.pos;
    this.physics.step(dt);
    const cur = this.physics.pos;
    const vel = this.physics.vel;
    const shot = this.shot;
    if (shot) shot.t += dt;

    const touched = new Set<Side>();
    for (const t of this.physics.drainTouches()) {
      if (t.kind === "rim") {
        if (t.speed > 120) this.events.sound("rim", Math.min(1, t.speed / 900));
        if (shot) {
          shot.live = false;
          shot.rim = true;
        }
        if (t.side !== undefined) this.events.push({ k: "net", side: t.side, power: 0.5 });
      } else if (t.kind === "board") {
        if (t.speed > 120) this.events.sound("board", Math.min(1, t.speed / 900));
        if (shot) shot.board = true;
      } else if (t.kind === "floor") {
        if (t.speed > 160) this.events.sound("bounce", Math.min(1, t.speed / 900));
        this.shot = null;
      } else if (t.kind === "shield") {
        this.events.sound("holy");
        this.events.burst(cur.x, cur.y, "#fff2a8", 12);
        this.shot = null;
      } else if (t.kind === "player" && t.side !== undefined) {
        const p = this.players[t.side];
        this.lastTouch = t.side;
        if (shot && shot.live && t.side !== shot.side && shot.kind !== "dunk") {
          // il canestro attaccato dal tiratore è quello difeso da chi tocca
          const h = hoop(t.side, this.physics.rimWidthOf(t.side));
          // interferenza: il pallone scendeva già sul ferro
          if (playing && vel.y > 220 && cur.y < RIM_Y - 10 && Math.abs(cur.x - h.center) < 75 && shot.t > 0.25) {
            this.events.banner("Interferenza!", 1.1, "#f5a00f");
            this.score(shot.side, shot.pts, "Canestro convalidato");
            return;
          }
          if (t.part === "front" || t.part === "back" || t.part === "head") {
            p.blocks++;
            p.meter = Math.min(1, p.meter + 0.2);
            this.blockFx(p);
            this.shot = null;
            const last = this.shotLog.at(-1);
            if (last) last.blocked = true;
          }
        } else if (!(shot && shot.live)) {
          // pallone libero che tocca un giocatore: lo prende (niente palleggi di testa infiniti)
          touched.add(t.side);
        }
      }
    }

    // il masso travolge chi gli sta davanti
    if (shot && shot.hard && shot.live) {
      const o = this.players[other(shot.side)];
      if (o.pose && Math.hypot(cur.x - o.pose.head.x, cur.y - o.pose.head.y) < o.headR + BALL_R + 10 && !o.has("fall")) {
        this.knock(o, cur.x < o.x ? 1 : -1, 600, 1.2);
        o.fx.flat = 1.2;
      }
    }

    // canestro: il pallone attraversa la linea del ferro scendendo, tra i due bordi
    for (const side of [0, 1] as Side[]) {
      const h = hoop(side, this.physics.rimWidthOf(side));
      if (prev.y < h.y && cur.y >= h.y && vel.y > 0) {
        const k = (h.y - prev.y) / Math.max(1e-6, cur.y - prev.y);
        const x = prev.x + (cur.x - prev.x) * k;
        if (insideRim(x, h, 3)) {
          const scorer = other(side);
          const s = this.shot;
          const pts = s && s.side === scorer ? s.pts : 2;
          const label = s?.kind === "dunk" ? "Schiacciata!" : pts === 3 ? "TRIPLA!" : s && !s.rim && !s.board ? "Ciuff!" : "Canestro!";
          if (s && s.side === scorer && s.kind !== "dunk") {
            this.players[scorer].fgm++;
            const last = this.shotLog.at(-1);
            if (last && last.side === scorer) last.made = true;
          }
          if (s?.kind === "dunk") this.players[scorer].fgm++;
          this.events.push({ k: "net", side, power: s && !s.rim ? 1.4 : 1 });
          this.events.sound(s && !s.rim && !s.board ? "swish" : "score");
          if (playing) this.score(scorer, pts, label);
          return;
        }
      }
    }

    // fine del tiro "vivo": sotto il ferro o lontano
    if (shot && shot.live && (cur.y > RIM_Y + 40 || shot.t > 2.5)) shot.live = false;

    // pallone fermo in cima al ferro o al tabellone: una spinta verso il campo
    if (Math.hypot(vel.x, vel.y) < 30 && cur.y < FLOOR - 80) {
      this.stuckT += dt;
      if (this.stuckT > 0.8) {
        this.stuckT = 0;
        this.physics.kick(cur.x < W / 2 ? 220 : -220, -260);
      }
    } else this.stuckT = 0;

    if (!playing) return;

    // prese: con le mani, col busto, o raccogliendo il pallone a terra
    const order = [...this.players].sort((a, b) => Math.abs(a.x - cur.x) - Math.abs(b.x - cur.x));
    for (const p of order) {
      if (cylinder || p.noPick > 0 || p.disabled || p.dunk || !p.pose) continue;
      if (this.shot && this.shot.live) continue;
      const near = (q: V, r: number) => Math.hypot(q.x - cur.x, q.y - cur.y) < r;
      const chest = { x: (p.pose.hip.x + p.pose.neck.x) / 2, y: (p.pose.hip.y + p.pose.neck.y) / 2 };
      const scoop = p.grounded && cur.y > FLOOR - 64 && Math.abs(cur.x - p.x) < 38;
      if (touched.has(p.side) || near(p.pose.frontArm.end, BALL_R + 18) || near(p.pose.backArm.end, BALL_R + 16) || near(chest, BALL_R + 26) || scoop) {
        const reb = this.shot?.rim || this.shot?.board;
        this.give(p);
        this.events.sound("catch");
        if (reb && !p.grounded) this.events.banner("Rimbalzo!", 0.6, "#d7d83a");
        break;
      }
    }
  }

  private score(scorer: Side, pts: 2 | 3, label: string) {
    const p = this.players[scorer];
    const o = this.players[other(scorer)];
    p.score += pts;
    o.meter = Math.min(1, o.meter + 0.2);
    this.shot = null;
    this.state = "score";
    this.freeze = 1.6;
    this.toward = other(scorer);
    this.events.banner(`${label} +${pts}`, 1.6, pts === 3 ? "#f5a00f" : "#d7d83a");
    this.events.shake(0.25);
    const h = hoop(other(scorer));
    for (let i = 0; i < 4; i++) this.events.burst(h.center + (i - 1.5) * 34, RIM_Y + 20, ["#5ed16a", "#d7d83a", "#f5a00f", "#ffffff"][i], 16, 360);
  }

  private finish() {
    this.state = "over";
    this.events.sound("buzzer");
  }

  get winner(): Side | -1 {
    const [a, b] = this.players;
    return a.score === b.score ? -1 : a.score > b.score ? 0 : 1;
  }
}
