/**
 * La partita, senza disegno: un passo alla volta (60 al secondo), con i comandi dei due giocatori
 * come dati. Stessi comandi e stesso seme = stessa partita.
 */
import type { Character } from "../characters";
import { BALL_R, CONFIG, DT, FLOOR, MID, RIM_Y, W } from "../config";
import { stepBall, type Ball, type Contact } from "./ball";
import { makeHoop, other, pointsFrom, type Hoop } from "./court";
import { Rng } from "./rng";
import { STOP_FX, hasFx, sealed, updatePowers, activateMove, activatePower, type Extra, type Fx, type Power } from "./powers";
import { arcFor, fatigueOf, shotError, solveShot } from "./shot";
import type { GameEvent, Input, Side, SoundName } from "./types";

export type Anim = "idle" | "run" | "dribble" | "jump" | "shoot" | "dunk" | "block" | "steal" | "stun" | "celebrate" | "dash";

export interface Stats {
  pts: number;
  fga: number;
  fgm: number;
  tpa: number;
  tpm: number;
  dunks: number;
  blocks: number;
  steals: number;
  lost: number;
}

export interface Player {
  side: Side;
  char: Character;
  x: number;
  y: number;
  vx: number;
  vy: number;
  px: number;
  py: number;
  dir: 1 | -1;
  grounded: boolean;
  /** posizione dei piedi allo stacco: decide se il tiro vale 2 o 3 */
  takeoffX: number;
  jumpCut: boolean;
  dashT: number;
  dashCd: number;
  dashDir: 1 | -1;
  /** secondi dalla fine dell'ultimo scatto */
  sinceDash: number;
  stun: number;
  /** appena presa la palla: non si può rubare */
  immune: number;
  noPick: number;
  /** tiro da terra partito: si rilascia in cima al salto */
  shootPending: boolean;
  dunk: { t: number; dur: number; x0: number; y0: number; x1: number; y1: number; miss: boolean } | null;
  /** dopo la schiacciata resta appeso al ferro un attimo */
  hang: number;
  lastHand: number;
  buf: { jump: number; hand: number; dash: number };
  anim: Anim;
  animT: number;
  dribbleT: number;
  /** secondi con la palla in questo possesso */
  holdT: number;
  stats: Stats;
  /** effetti a tempo (superpoteri, mosse personali) */
  fx: Partial<Record<Fx, number>>;
  /** carica della mossa personale (0…1) */
  meter: number;
  /** mossa "al prossimo tiro" (masso, tripla, catapulta, consegna) */
  armed: "rock" | "triple" | "catapult" | "carry" | string | null;
  ramT: number;
}

export interface Team {
  side: Side;
  roster: Character[];
  /** un giocatore per personaggio (tiene le sue statistiche anche in panchina) */
  players: Player[];
  active: number;
  energy: number[];
  score: number;
  power: Power;
  powerUsed: boolean;
}

export interface Shot {
  side: Side;
  pts: 2 | 3;
  kind: "jump" | "dunk";
  t: number;
  /** ancora in volo: non ha toccato ferro, tabellone o parquet */
  flying: boolean;
  touchedRim: boolean;
  touchedBoard: boolean;
  /** tiro "imprendibile" (masso, catapulta…): non si stoppa, travolge chi lo tocca */
  hard?: boolean;
}

export type MatchState = "tipoff" | "play" | "score" | "over";

export interface MatchOptions {
  teams: [Character[], Character[]];
  powers?: [Power, Power];
  seed?: number;
  duration?: number;
}

const P = CONFIG.player;
const emptyStats = (): Stats => ({ pts: 0, fga: 0, fgm: 0, tpa: 0, tpm: 0, dunks: 0, blocks: 0, steals: 0, lost: 0 });
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Match {
  readonly rng: Rng;
  readonly seed: number;
  hoops: [Hoop, Hoop] = [makeHoop(0), makeHoop(1)];
  teams: [Team, Team];
  players: [Player, Player];
  ball: Ball = { x: MID, y: FLOOR - 200, vx: 0, vy: 0, px: MID, py: FLOOR - 200, angle: 0, spin: 0 };
  owner: Side | -1 = -1;
  shot: Shot | null = null;
  state: MatchState = "tipoff";
  stateT: number = CONFIG.match.tipoffDelay;
  time: number;
  golden = false;
  /** sirena suonata: si aspetta solo il tiro in volo */
  buzzer = false;
  clock = 0;
  tick = 0;
  events: GameEvent[] = [];
  winner: Side | -1 = -1;
  lastScorer: Side | -1 = -1;
  private contacts: Contact[] = [];
  /** cose che attraversano il campo (mosse personali) */
  extras: Extra[] = [];
  /** apertura del ferro di ogni canestro (il King la restringe) */
  rimOpening: [number, number] = [CONFIG.hoop.rimOpening, CONFIG.hoop.rimOpening];
  /** registro dei tiri (per lo script di bilanciamento) */
  shotLog: { side: Side; pts: 2 | 3; dist: number; pressure: number; energy: number; made: boolean }[] = [];

  constructor(opts: MatchOptions) {
    this.seed = opts.seed ?? 1;
    this.rng = new Rng(this.seed);
    this.time = opts.duration ?? CONFIG.match.duration;
    const powers = opts.powers ?? ["gelo", "gelo"];
    this.teams = [0, 1].map((n) => {
      const side = n as Side;
      const roster = opts.teams[side];
      return { side, roster, players: roster.map((c) => this.makePlayer(c, side)), active: 0, energy: roster.map(() => CONFIG.energy.max), score: 0, power: powers[side], powerUsed: false };
    }) as [Team, Team];
    this.players = [this.teams[0].players[0], this.teams[1].players[0]];
    this.tipoff();
  }

  private makePlayer(char: Character, side: Side): Player {
    const x = side === 0 ? MID - 140 : MID + 140;
    return {
      side,
      char,
      x,
      y: FLOOR,
      vx: 0,
      vy: 0,
      px: x,
      py: FLOOR,
      dir: side === 0 ? 1 : -1,
      grounded: true,
      takeoffX: x,
      jumpCut: false,
      dashT: 0,
      dashCd: 0,
      dashDir: side === 0 ? 1 : -1,
      sinceDash: 9,
      stun: 0,
      immune: 0,
      noPick: 0,
      shootPending: false,
      dunk: null,
      hang: 0,
      lastHand: -9,
      buf: { jump: 0, hand: 0, dash: 0 },
      anim: "idle",
      animT: 0,
      dribbleT: 0,
      holdT: 0,
      stats: emptyStats(),
      fx: {},
      meter: 0,
      armed: null,
      ramT: 0,
    };
  }

  // ------------------------------------------------------------------ utilità

  opp(p: Player) {
    return this.players[other(p.side)];
  }
  /** il canestro che attacca il giocatore */
  target(p: Player) {
    return this.hoops[other(p.side)];
  }
  hasBall(p: Player) {
    return this.owner === p.side;
  }
  energy(p: Player) {
    const t = this.teams[p.side];
    return t.energy[t.active];
  }
  private spend(p: Player, cost: number) {
    const t = this.teams[p.side];
    const amount = cost / p.char.energy;
    t.energy[t.active] = Math.max(0, t.energy[t.active] - amount);
    this.events.push({ k: "spend", side: p.side, amount: Math.round(amount) });
  }
  /** aggiunge (o toglie) energia al personaggio in campo */
  addEnergy(p: Player, amount: number) {
    const t = this.teams[p.side];
    t.energy[t.active] = Math.max(0, Math.min(CONFIG.energy.max, t.energy[t.active] + amount));
    if (amount < 0) this.events.push({ k: "spend", side: p.side, amount: Math.round(-amount) });
  }
  /** carica della mossa personale */
  private charge(p: Player, amount: number) {
    p.meter = Math.min(1, p.meter + amount);
  }
  /** il giocatore non controlla (stordito, congelato, inchinato…) */
  stopped(p: Player) {
    return p.stun > 0 || STOP_FX.some((f) => hasFx(p, f));
  }

  /** perde la palla, che parte con questa velocità */
  drop(p: Player, vx: number, vy: number) {
    if (this.owner !== p.side) return;
    const b = this.heldPos(p);
    this.owner = -1;
    this.shot = null;
    Object.assign(this.ball, { x: b.x, y: b.y, vx, vy });
    p.noPick = Math.max(p.noPick, CONFIG.pickup.afterLose + 0.3);
    p.dunk = null;
    p.shootPending = false;
    p.stats.lost++;
  }

  /** colpito (carica, gatti, onda, bomba): perde la palla, vola via e resta a terra un attimo */
  knock(o: Player, dir: 1 | -1, power: number, stun: number) {
    this.drop(o, dir * 160, -460);
    o.dunk = null;
    o.vx = dir * power;
    o.vy = -480;
    o.grounded = false;
    o.stun = Math.max(o.stun, stun);
    this.events.push({ k: "shake", power: 0.3 });
    this.events.push({ k: "burst", x: o.x, y: o.y - 90, color: "#ffffff", n: 14 });
    this.sound("block");
  }

  /** cambio: entra dalla panchina il giocatore `idx` (solo nei secondi dopo un canestro) */
  substitute(side: Side, idx: number) {
    const t = this.teams[side];
    if (this.state !== "score" || idx === t.active || idx < 0 || idx >= t.players.length) return false;
    const out = t.players[t.active];
    const inn = t.players[idx];
    Object.assign(inn, { x: out.x, y: out.y, px: out.px, py: out.py, vx: 0, vy: 0, dir: out.dir, grounded: out.grounded, stun: 0, fx: {}, dunk: null, shootPending: false, dashT: 0, hang: 0, anim: "idle" as Anim, animT: 0 });
    t.active = idx;
    this.players[side] = inn;
    if (this.owner === side) this.give(inn);
    this.banner(`CAMBIO: ${inn.char.nick.toUpperCase()}`, side === 0 ? "#7cf06a" : "#6fd3ff");
    this.sound("sub");
    return true;
  }

  private sound(name: SoundName, vol?: number) {
    this.events.push({ k: "sound", name, vol });
  }
  private banner(text: string, color?: string, big = false) {
    this.events.push({ k: "banner", text, color, big });
  }
  /** svuota gli eventi (li legge chi disegna e suona) */
  drain(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** dove sta la palla quando la tiene questo giocatore */
  heldPos(p: Player) {
    const d = p.dir;
    const Hd = CONFIG.hold;
    if (p.dunk) return { x: p.x + d * Hd.dunkX, y: p.y - Hd.dunkY };
    if (!p.grounded || p.shootPending) return { x: p.x + d * Hd.airX, y: p.y - Hd.airY };
    const D = CONFIG.dribble;
    const period = Math.abs(p.vx) > 60 ? D.periodRun : D.period;
    const u = (p.dribbleT % period) / period;
    return { x: p.x + d * D.offset, y: FLOOR - BALL_R - D.height * Math.abs(Math.cos(Math.PI * u)) };
  }

  /** mani: in aria senza palla sono alzate (stoppate), a terra all'altezza del petto */
  handPoints(p: Player) {
    if (!p.grounded) {
      const up = hasFx(p, "big") ? 40 : hasFx(p, "shrink") ? -20 : 0;
      return [{ x: p.x + p.dir * 26, y: p.y - 150 - up }, { x: p.x + p.dir * 6, y: p.y - 156 - up }];
    }
    return [{ x: p.x + p.dir * 40, y: p.y - 70 }];
  }
  /** raggio della mano che stoppa (il gigante col boombox stoppa tutto) */
  blockReach(p: Player) {
    return CONFIG.block.reach * (hasFx(p, "big") ? 1.8 : hasFx(p, "shrink") ? 0.7 : 1);
  }

  // ------------------------------------------------------------------ inizio, canestro, fine

  private tipoff() {
    const [a, b] = this.players;
    for (const p of [a, b]) {
      p.x = p.px = p.side === 0 ? MID - 140 : MID + 140;
      p.y = p.py = FLOOR;
      p.vx = p.vy = 0;
      p.grounded = true;
      p.dunk = null;
      p.shootPending = false;
      p.stun = p.dashT = 0;
      p.dir = p.side === 0 ? 1 : -1;
    }
    this.owner = -1;
    this.shot = null;
    Object.assign(this.ball, { x: MID, y: FLOOR - 190, vx: 0, vy: 0, px: MID, py: FLOOR - 190, spin: 0 });
    this.state = "tipoff";
    this.stateT = CONFIG.match.tipoffDelay;
  }

  private restartAfterScore(conceder: Side) {
    const c = this.players[conceder];
    const s = this.opp(c);
    const h = this.hoops[conceder];
    for (const p of [c, s]) {
      p.vx = p.vy = 0;
      p.y = p.py = FLOOR;
      p.grounded = true;
      p.dunk = null;
      p.shootPending = false;
      p.dashT = 0;
      p.stun = 0;
      p.hang = 0;
    }
    c.x = c.px = h.center + h.dir * 150;
    s.x = s.px = MID;
    c.dir = h.dir;
    s.dir = -h.dir as 1 | -1;
    this.give(c);
    this.state = "play";
  }

  private score(scorer: Side, pts: 2 | 3, kind: "jump" | "dunk", swish: boolean) {
    const team = this.teams[scorer];
    const p = this.players[scorer];
    team.score += pts;
    p.stats.pts += pts;
    const last = this.shotLog.at(-1);
    if (kind === "jump" && last && last.side === scorer) last.made = true;
    p.stats.fgm++;
    if (pts === 3) p.stats.tpm++;
    if (kind === "dunk") p.stats.dunks++;
    this.lastScorer = scorer;
    this.shot = null;
    this.state = "score";
    this.stateT = Math.max(CONFIG.match.afterScore, CONFIG.match.subWindow);
    this.charge(this.players[other(scorer)], 0.12);
    const h = this.hoops[other(scorer)];
    this.events.push({ k: "score", side: scorer, pts, kind, swish, x: h.center, y: h.y });
    this.events.push({ k: "net", side: h.side, power: swish ? 1.5 : 1 });
    this.sound(swish ? "swish" : "net");
    this.sound("crowd", kind === "dunk" || pts === 3 ? 1 : 0.6);
    this.banner(kind === "dunk" ? "SCHIACCIATA!" : pts === 3 ? "DA TRE!" : swish ? "CIUFF!" : "CANESTRO!", kind === "dunk" ? "#ff7a1a" : pts === 3 ? "#f5c518" : "#7cf06a", true);
  }

  private endRegulation() {
    this.buzzer = false;
    const [a, b] = this.teams;
    if (a.score !== b.score) return this.finish();
    this.golden = true;
    this.banner("GOLDEN BASKET", "#f5c518", true);
    this.sound("whistle");
    this.tipoff();
  }

  private finish() {
    const [a, b] = this.teams;
    this.state = "over";
    this.winner = a.score === b.score ? -1 : a.score > b.score ? 0 : 1;
  }

  // ------------------------------------------------------------------ passo

  step(inputs: [Input, Input]) {
    if (this.state === "over") return;
    const dt = DT;
    this.tick++;
    this.clock += dt;
    for (const p of this.players) {
      p.px = p.x;
      p.py = p.y;
    }

    if (this.state === "tipoff") {
      this.stateT -= dt;
      this.ball.px = this.ball.x;
      this.ball.py = this.ball.y;
      if (this.stateT <= 0) {
        this.state = "play";
        this.ball.vy = -720;
        this.sound("whistle");
      }
      this.regen(dt);
      return;
    }

    if (this.state === "score") {
      this.stateT -= dt;
      // finestra dei cambi
      inputs.forEach((inp, i) => {
        if (inp.subTo >= 0) this.substitute(i as Side, inp.subTo);
      });
      const idle: Input = { left: false, right: false, jump: false, jumpPressed: false, handPressed: false, dashPressed: false, powerPressed: false, movePressed: false, subTo: -1 };
      for (const p of this.players) this.updatePlayer(p, idle, dt);
      this.updateBall(dt, false);
      this.regen(dt);
      if (this.stateT <= 0) {
        if (this.golden) return this.finish();
        if (this.time <= 0) return this.endRegulation();
        this.restartAfterScore(other(this.lastScorer as Side));
      }
      return;
    }

    // tempo: alla sirena vale solo il tiro già in volo
    if (!this.golden && !this.buzzer) {
      this.time -= dt;
      if (this.time <= 0) {
        this.time = 0;
        this.buzzer = true;
        this.sound("buzzer");
      }
    }
    if (this.buzzer && !(this.shot && this.owner === -1)) return this.endRegulation();

    const frozen = this.buzzer;
    this.players.forEach((p, i) => this.updatePlayer(p, frozen ? { ...inputs[i], left: false, right: false, jumpPressed: false, handPressed: false, dashPressed: false } : inputs[i], dt));
    this.bodies();
    updatePowers(this, dt);
    this.updateBall(dt, !frozen);
    this.regen(dt);
  }

  private regen(dt: number) {
    const E = CONFIG.energy;
    for (const t of this.teams)
      t.energy.forEach((v, i) => {
        const c = t.roster[i];
        t.energy[i] = Math.min(E.max, v + (i === t.active ? E.regenCourt : E.regenBench) * c.energy * dt);
      });
  }

  // ------------------------------------------------------------------ giocatori

  private updatePlayer(p: Player, input: Input, dt: number) {
    let inp = input;
    p.animT += dt;
    p.stun = Math.max(0, p.stun - dt);
    p.immune = Math.max(0, p.immune - dt);
    p.noPick = Math.max(0, p.noPick - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    if (p.dashT > 0) {
      p.dashT -= dt;
      if (p.dashT <= 0) p.sinceDash = 0;
    } else p.sinceDash += dt;
    for (const k of ["jump", "hand", "dash"] as const) p.buf[k] = Math.max(0, p.buf[k] - dt);
    for (const k of Object.keys(p.fx) as Fx[]) {
      const v = (p.fx[k] ?? 0) - dt;
      if (v <= 0) delete p.fx[k];
      else p.fx[k] = v;
    }
    if (this.state === "play") this.charge(p, dt / CONFIG.move.fillTime);
    if (this.hasBall(p)) p.holdT += dt;

    if (p.dunk) return this.updateDunk(p, dt);

    // tasti appena premuti: restano validi per un attimo (buffer)
    const B = CONFIG.input.buffer;
    if (inp.jumpPressed) p.buf.jump = B;
    if (inp.dashPressed) p.buf.dash = B;
    // "Confusione": sinistra e destra invertite
    if (hasFx(p, "confused")) inp = { ...inp, left: inp.right, right: inp.left };
    // superpotere e mossa personale
    if (this.state === "play" && !this.stopped(p)) {
      if (inp.powerPressed) activatePower(this, p);
      if (inp.movePressed) activateMove(this, p);
    }
    if (inp.handPressed) {
      // due tocchi su "mano" vicino al ferro: schiacciata
      if (this.hasBall(p) && this.clock - p.lastHand <= CONFIG.dunk.doubleTap && this.canDunk(p) && !this.stopped(p)) {
        p.lastHand = -9;
        this.startDunk(p);
        return;
      }
      p.lastHand = this.clock;
      p.buf.hand = B;
    }

    const control = !this.stopped(p) && this.state === "play";
    const mine = this.hasBall(p);
    const h = this.target(p);
    const toHoop: 1 | -1 = h.center > p.x ? 1 : -1;
    const fatigue = fatigueOf(this.energy(p));

    // scatto
    if (control && p.buf.dash > 0 && p.dashCd <= 0 && p.grounded && !p.shootPending && this.energy(p) >= CONFIG.energy.costDash) {
      p.buf.dash = 0;
      p.dashDir = inp.left !== inp.right ? (inp.right ? 1 : -1) : p.dir;
      p.dashT = CONFIG.dash.time;
      p.dashCd = CONFIG.dash.cooldown;
      this.spend(p, CONFIG.energy.costDash);
      this.sound("dash");
    }

    // corsa (le mosse personali la cambiano)
    let sp = P.run * p.char.speed * (1 - CONFIG.energy.speedPenalty * fatigue);
    if (mine) sp *= P.ballSpeed;
    if (hasFx(p, "slow")) sp *= 0.5;
    if (hasFx(p, "high")) sp *= 0.65;
    if (hasFx(p, "rush") || hasFx(p, "bike")) sp *= 1.75;
    else if (hasFx(p, "speed") || hasFx(p, "board")) sp *= 1.4;
    let want = control ? ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * sp : 0;
    if (control && hasFx(p, "high")) want += Math.sin(this.clock * 4) * 200;
    const accel = p.grounded ? (hasFx(p, "slime") ? 2.5 : P.accelGround) : P.accelAir;
    if (p.dashT > 0) p.vx = p.dashDir * CONFIG.dash.speed;
    else p.vx += (want - p.vx) * Math.min(1, dt * accel);
    // "Asado rovente": saltella e non riesce a tirare
    if (control && hasFx(p, "burn") && p.grounded) p.buf.jump = CONFIG.input.buffer;

    // salto (dopo uno scatto verso il canestro, con la palla e vicino: schiacciata)
    if (control && p.buf.jump > 0 && p.grounded && !p.shootPending) {
      p.buf.jump = 0;
      const afterDash = p.dashT > 0 || p.sinceDash <= CONFIG.dash.dunkWindow;
      if (mine && afterDash && p.dashDir === toHoop && this.canDunk(p)) return this.startDunk(p);
      p.vy = -P.jumpSpeed * p.char.jump * (hasFx(p, "burn") ? 0.45 : 1) * (hasFx(p, "slime") ? 0.75 : 1);
      p.grounded = false;
      p.jumpCut = false;
      p.takeoffX = p.x;
      this.sound("jump");
    } else if (control && inp.jump && hasFx(p, "climb") && !p.grounded && p.y > RIM_Y + 140 && p.vy > -320) {
      // "Scalata": tenendo premuto salto si arrampica fino al ferro
      p.vy = -480;
    } else if (!inp.jump && !p.grounded && !p.jumpCut && !p.shootPending && p.vy < -300) {
      p.vy *= P.jumpCut;
      p.jumpCut = true;
    }

    // mano: tiro o rubata
    if (control && p.buf.hand > 0) {
      p.buf.hand = 0;
      if (mine) {
        if (!p.shootPending && !hasFx(p, "burn")) {
          if (p.grounded) {
            p.vy = -P.jumpSpeed * p.char.jump * CONFIG.shot.jumpFraction;
            p.grounded = false;
            p.jumpCut = true;
            p.takeoffX = p.x;
            p.shootPending = true;
            p.dir = toHoop;
          } else this.release(p, true);
        }
      } else this.trySteal(p);
    }

    // gravità
    if (p.hang > 0) {
      p.hang -= dt;
      p.vy = 0;
    } else p.vy += P.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y >= FLOOR) {
      if (!p.grounded) p.animT = 0;
      p.y = FLOOR;
      p.vy = 0;
      p.grounded = true;
      p.jumpCut = false;
      if (p.shootPending && this.hasBall(p)) this.release(p, false);
    } else p.grounded = false;
    p.x = clamp(p.x, P.margin, W - P.margin);

    // tiro da terra: si rilascia in cima al salto
    if (p.shootPending && this.hasBall(p) && p.vy >= -60) this.release(p, false);
    if (!this.hasBall(p)) p.shootPending = false;

    // verso: col pallone guarda il canestro, in difesa l'avversario
    const o = this.opp(p);
    if (p.dashT > 0) p.dir = p.dashDir;
    else if (p.shootPending) p.dir = toHoop;
    else if (Math.abs(p.vx) > 40 && !(this.hasBall(o) && p.grounded)) p.dir = p.vx > 0 ? 1 : -1;
    else if (mine) p.dir = Math.abs(p.vx) > 40 ? (p.vx > 0 ? 1 : -1) : toHoop;
    else p.dir = o.x > p.x ? 1 : -1;

    if (mine && p.grounded) {
      const D = CONFIG.dribble;
      const period = Math.abs(p.vx) > 60 ? D.periodRun : D.period;
      const before = Math.floor(p.dribbleT / period + 0.5);
      p.dribbleT += dt;
      if (Math.floor(p.dribbleT / period + 0.5) !== before) this.sound("dribble", 0.5);
    }
    this.chooseAnim(p);
  }

  private chooseAnim(p: Player) {
    const set = (a: Anim) => {
      if (p.anim !== a) {
        p.anim = a;
        p.animT = 0;
      }
    };
    if (p.dunk || p.hang > 0) return set("dunk");
    if (this.stopped(p)) return set("stun");
    if (this.state === "score" && this.lastScorer === p.side && p.grounded) return set("celebrate");
    if ((p.anim === "shoot" && p.animT < 0.35) || (p.anim === "steal" && p.animT < 0.25)) return;
    if (p.dashT > 0) return set("dash");
    if (!p.grounded) return set(this.hasBall(p) || p.shootPending ? "jump" : "block");
    if (this.hasBall(p)) return set("dribble");
    set(Math.abs(p.vx) > 30 ? "run" : "idle");
  }

  canDunk(p: Player) {
    const h = this.target(p);
    return this.hasBall(p) && Math.abs(h.center - p.x) <= CONFIG.dunk.range;
  }

  private startDunk(p: Player) {
    const D = CONFIG.dunk;
    const h = this.target(p);
    const dist = Math.abs(h.center - p.x);
    const tired = this.energy(p) < D.tiredEnergy;
    this.spend(p, CONFIG.energy.costDunk);
    p.shootPending = false;
    p.dashT = 0;
    p.dir = h.center > p.x ? 1 : -1;
    // arriva davanti al ferro con la palla sopra l'anello
    const x1 = h.center + h.dir * CONFIG.hold.dunkX;
    const y1 = RIM_Y - 30 + CONFIG.hold.dunkY;
    p.dunk = { t: 0, dur: D.timeMin + (D.timeMax - D.timeMin) * Math.min(1, dist / D.range), x0: p.x, y0: p.y, x1, y1, miss: tired && this.rng.chance(D.tiredMiss) };
    p.grounded = false;
    p.takeoffX = p.x;
    p.stats.fga++;
    this.sound("jump");
    this.events.push({ k: "slowmo", time: 0.35 });
    this.events.push({ k: "zoom", x: h.center, y: h.y, time: 0.6 });
  }

  private updateDunk(p: Player, dt: number) {
    const d = p.dunk!;
    const h = this.target(p);
    const o = this.opp(p);
    d.t += dt;
    const k = Math.min(1, d.t / d.dur);
    const e = 1 - (1 - k) * (1 - k);
    p.x = d.x0 + (d.x1 - d.x0) * e;
    p.y = d.y0 + (d.y1 - d.y0) * e - Math.sin(k * Math.PI) * 70;
    p.vx = (p.x - p.px) / dt;
    p.vy = (p.y - p.py) / dt;
    const b = this.heldPos(p);
    this.ball.px = this.ball.x;
    this.ball.py = this.ball.y;
    this.ball.x = b.x;
    this.ball.y = b.y;
    // stoppata sulla schiacciata: il difensore in aria arriva con la mano sulla palla
    if (k < CONFIG.dunk.blockable && !o.grounded && !this.stopped(o) && !o.dunk) {
      if (this.handPoints(o).some((q) => Math.hypot(q.x - b.x, q.y - b.y) < CONFIG.dunk.blockReach * (hasFx(o, "big") ? 1.5 : 1))) {
        this.charge(o, 0.2);
        p.dunk = null;
        p.stun = 0.35;
        p.vy = 0;
        p.vx = -p.dir * 180;
        this.owner = -1;
        Object.assign(this.ball, { vx: -p.dir * 520, vy: -260, spin: 0 });
        p.noPick = CONFIG.pickup.afterLose;
        o.stats.blocks++;
        p.stats.lost++;
        this.blockFx(o);
        return;
      }
    }
    if (k >= 1) {
      p.dunk = null;
      p.hang = 0.22;
      p.vx = 0;
      p.vy = 0;
      this.owner = -1;
      p.noPick = 0.5;
      if (d.miss) {
        // stanco: la palla sbatte sul ferro ed esce
        Object.assign(this.ball, { x: h.front - h.dir * 2, y: RIM_Y - BALL_R - 8, vx: h.dir * 260, vy: -480, spin: 4 });
        this.shot = { side: p.side, pts: 2, kind: "dunk", t: 0, flying: false, touchedRim: true, touchedBoard: false };
        this.sound("rim", 1);
        this.banner("SUL FERRO!", "#ff5a4d");
        return;
      }
      Object.assign(this.ball, { x: h.center, y: RIM_Y - BALL_R - 4, vx: 0, vy: 820, spin: 0 });
      this.shot = { side: p.side, pts: 2, kind: "dunk", t: 0, flying: true, touchedRim: false, touchedBoard: false };
      this.sound("dunk");
      this.events.push({ k: "shake", power: 0.6 });
    }
  }

  private blockFx(by: Player) {
    this.events.push({ k: "flash", x: this.ball.x, y: this.ball.y });
    this.shot = null;
    this.banner("STOPPATA!", "#ff5a4d", true);
    this.sound("block");
    this.events.push({ k: "shake", power: 0.3 });
    this.events.push({ k: "slowmo", time: 0.2 });
    by.anim = "block";
    by.animT = 0;
  }

  /** rilascio del tiro: traiettoria perfetta + errore */
  private release(p: Player, manual: boolean) {
    const h = this.target(p);
    const o = this.opp(p);
    const b = this.heldPos(p);
    const dist = Math.abs(h.center - p.x);
    const pts = p.armed === "triple" ? 3 : pointsFrom(p.takeoffX, p.side);
    const toHoop = h.center > p.x ? 1 : -1;
    const energy = this.energy(p);
    // difensore: più è vicino più disturba; se salta in faccia ancora di più; da dietro poco
    const S = CONFIG.shot;
    const dx = Math.abs(o.x - p.x);
    let pressure = 0;
    if (dx < S.defenderRange && o.stun <= 0) {
      pressure = 1 - dx / S.defenderRange;
      if (!o.grounded && o.y < p.y + 60) pressure *= S.defenderJumping;
      if ((o.x - p.x) * toHoop < -10) pressure *= 0.4;
    }
    const apex = manual && Math.abs(p.vy) < S.apexWindow;
    // masso, tripla del pirata, catapulta, consegna: il tiro va dentro (e la tripla vale 3)
    const armed = p.armed;
    const sure = armed === "rock" || armed === "triple" || armed === "catapult" || armed === "carry" || hasFx(p, "carry");
    let sigma = shotError({ dist, energy, pressure, apex });
    if (hasFx(p, "high")) sigma *= 1.8;
    if (sure) sigma = 0;
    const plan = solveShot(b.x, b.y, h.center + this.rng.gauss() * sigma, h.y, arcFor(dist));
    this.spend(p, pts === 3 ? CONFIG.energy.cost3 : CONFIG.energy.cost2);
    Object.assign(this.ball, { x: b.x, y: b.y, vx: plan.vx, vy: plan.vy, spin: -toHoop * S.backspin });
    this.owner = -1;
    this.shot = { side: p.side, pts, kind: "jump", t: 0, flying: true, touchedRim: false, touchedBoard: false, hard: sure };
    p.armed = null;
    delete p.fx.carry;
    this.shotLog.push({ side: p.side, pts, dist, pressure, energy, made: false });
    p.shootPending = false;
    p.noPick = CONFIG.pickup.afterLose;
    p.holdT = 0;
    p.stats.fga++;
    if (pts === 3) p.stats.tpa++;
    p.anim = "shoot";
    p.animT = 0;
    this.sound("shot");
    if (apex && pressure < 0.5) this.banner("RILASCIO PERFETTO", "#7cf06a");
  }

  private trySteal(p: Player) {
    const o = this.opp(p);
    p.anim = "steal";
    p.animT = 0;
    if (!this.hasBall(o) || !o.grounded || o.dunk || o.shootPending || o.immune > 0 || hasFx(o, "carry")) return;
    const b = this.heldPos(o);
    const hand = { x: p.x + p.dir * 44, y: p.y - 80 };
    const St = CONFIG.steal;
    if (Math.hypot(b.x - hand.x, b.y - hand.y) > St.reach) return;
    let chance = St.base + (b.y > FLOOR - BALL_R - 26 ? St.lowBall : 0);
    if ((p.x - o.x) * o.dir < 0) chance *= St.behind;
    if (this.stopped(o)) chance = 1;
    if (hasFx(p, "rush")) chance *= 1.6;
    if (this.rng.chance(chance)) {
      o.noPick = CONFIG.pickup.afterLose;
      o.stats.lost++;
      p.stats.steals++;
      this.charge(p, 0.15);
      this.events.push({ k: "flash", x: b.x, y: b.y });
      this.give(p);
      this.banner("RUBATA!", "#36c5ff");
      this.sound("steal");
    } else {
      p.stun = St.failStun;
      this.sound("miss");
    }
  }

  /** palla a un giocatore; se cambia squadra, chi la prende non può perderla subito */
  give(p: Player) {
    if (this.owner !== p.side) p.immune = CONFIG.steal.immunity;
    this.owner = p.side;
    this.shot = null;
    p.holdT = 0;
    p.dribbleT = 0;
    const b = this.heldPos(p);
    Object.assign(this.ball, { x: b.x, y: b.y, vx: 0, vy: 0 });
  }

  /**
   * Contatto tra i due giocatori: non è un muro (si sta anche uno addosso all'altro), ma chi ha la
   * palla e spinge contro un difensore piazzato rallenta molto. Lo scatto passa senza rallentare.
   */
  private bodies() {
    const [a, b] = this.players;
    if (a.dunk || b.dunk || this.owner === -1) return;
    const c = this.players[this.owner];
    const d = this.opp(c);
    if (Math.abs(c.y - d.y) > 90 || c.dashT > 0) return;
    const dx = d.x - c.x;
    if (Math.abs(dx) >= P.halfWidth * 2) return;
    // spinge verso il difensore: rallenta
    if (c.vx * dx > 0 && d.grounded && d.stun <= 0) c.x -= c.vx * DT * (1 - P.contactSlow);
  }

  // ------------------------------------------------------------------ palla

  private updateBall(dt: number, playing: boolean) {
    const ball = this.ball;
    if (this.owner !== -1) {
      const p = this.players[this.owner];
      if (p.dunk) return;
      const b = this.heldPos(p);
      ball.px = ball.x;
      ball.py = ball.y;
      ball.x = b.x;
      ball.y = b.y;
      ball.angle += (p.vx * dt) / BALL_R;
      return;
    }

    if (this.state === "tipoff") return;
    this.contacts.length = 0;
    stepBall(ball, this.hoops, dt, this.contacts);
    const shot = this.shot;
    if (shot) shot.t += dt;

    for (const c of this.contacts) {
      if (c.kind === "through") {
        const scorer = other(c.side);
        if (this.state !== "play") continue;
        if (sealed(this, c.side)) {
          // "Miracolo divino": la luce sopra il ferro respinge la palla
          ball.y = RIM_Y - 70;
          ball.vy = -Math.abs(ball.vy) * 0.6 - 200;
          ball.vx = this.hoops[c.side].dir * 320;
          this.shot = null;
          this.sound("holy");
          continue;
        }
        const s = this.shot;
        const pts = s && s.side === scorer ? s.pts : 2;
        this.score(scorer, pts, s && s.side === scorer ? s.kind : "jump", !!s && !s.touchedRim && !s.touchedBoard);
        return;
      }
      if (c.kind === "rim") {
        if (c.speed > 90) this.sound("rim", Math.min(1, c.speed / 700));
        this.events.push({ k: "net", side: c.side, power: 0.4 });
        if (shot) {
          shot.flying = false;
          shot.touchedRim = true;
        }
      } else if (c.kind === "board") {
        if (c.speed > 90) this.sound("board", Math.min(1, c.speed / 700));
        if (shot) {
          shot.flying = false;
          shot.touchedBoard = true;
        }
      } else if (c.kind === "floor") {
        this.sound("bounce", Math.min(1, c.speed / 700));
        this.shot = null;
      }
    }

    // stoppata: un difensore in aria tocca la palla nella prima parte del volo
    if (this.shot && this.shot.kind === "jump" && this.shot.flying && this.shot.t < CONFIG.block.window) {
      const d = this.players[other(this.shot.side)];
      if (!d.grounded && !this.stopped(d) && this.handPoints(d).some((q) => Math.hypot(q.x - ball.x, q.y - ball.y) < this.blockReach(d) + BALL_R)) {
        if (this.shot.hard) {
          // il masso non si stoppa: travolge chi lo tocca
          this.knock(d, ball.vx > 0 ? 1 : -1, 500, 1.1);
          return;
        }
        this.charge(d, 0.2);
        const dir = ball.vx > 0 ? -1 : 1;
        ball.vx = dir * (180 + Math.abs(ball.vx) * 0.3);
        ball.vy = Math.max(-150, ball.vy * 0.2);
        d.stats.blocks++;
        this.players[this.shot.side].stats.lost++;
        this.blockFx(d);
      }
    }

    if (!playing) return;
    // palla libera: la prende chi ci arriva (non in volo verso il canestro, non sopra il ferro)
    if (this.shot && this.shot.flying) return;
    for (const h of this.hoops) if (Math.abs(ball.x - h.center) < 60 && ball.y < RIM_Y + 6 && ball.y > RIM_Y - 110) return;
    const order = [...this.players].sort((a, b) => Math.abs(a.x - ball.x) - Math.abs(b.x - ball.x));
    for (const p of order) {
      if (p.noPick > 0 || this.stopped(p) || p.dunk) continue;
      const top = p.y - P.height - (p.grounded ? 0 : 28);
      const cy = clamp(ball.y, top, p.y - 10);
      if (Math.hypot(ball.x - p.x, ball.y - cy) < P.halfWidth + CONFIG.pickup.reach) {
        this.give(p);
        this.sound("catch");
        return;
      }
    }
  }
}
