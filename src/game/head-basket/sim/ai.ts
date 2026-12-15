/**
 * Il computer. Usa gli stessi comandi di una persona (Input) e vede solo quello che vede una
 * persona (posizioni di giocatori e palla). Decide ogni tanto (tempo di reazione) e sbaglia come
 * un umano: a volte esita, a volte salta in ritardo. Niente vantaggi nascosti.
 */
import { CONFIG, FLOOR, MID, RIM_Y } from "../config";
import { other } from "./court";
import type { Match, Player } from "./match";
import { Rng } from "./rng";
import { NO_INPUT, type Input, type Side } from "./types";

export type Level = 0 | 1 | 2;

interface Params {
  /** secondi tra una decisione e l'altra */
  react: number;
  /** probabilità di tentare una rubata quando è a contatto */
  steal: number;
  /** probabilità di saltare su un tiro o una schiacciata vicini */
  block: number;
  /** probabilità di andare a schiacciare quando può */
  dunk: number;
  /** probabilità di usare lo scatto per superare */
  dash: number;
  /** salta e tira da solo in cima al salto (più preciso) */
  manual: number;
  /** a volte sbaglia direzione o esita */
  sloppy: number;
  /** quanto spesso usa superpotere e mossa personale quando conviene */
  special: number;
}

const LEVELS: Params[] = [
  { react: 0.34, steal: 0.08, block: 0.3, dunk: 0.35, dash: 0.12, manual: 0, sloppy: 0.18, special: 0.15 },
  { react: 0.2, steal: 0.14, block: 0.55, dunk: 0.6, dash: 0.25, manual: 0.4, sloppy: 0.08, special: 0.35 },
  { react: 0.11, steal: 0.15, block: 0.8, dunk: 0.8, dash: 0.4, manual: 0.85, sloppy: 0.03, special: 0.6 },
];

type Plan = "drive" | "mid" | "three";

export class Cpu {
  private rng: Rng;
  private p: Params;
  private think = 0;
  private moveTo: number | null = null;
  private jumpHold = 0;
  private plan: Plan | null = null;
  private spot = 0;
  private manual = false;
  private owner: number = -2;
  private queue: (keyof Pick<Input, "jumpPressed" | "handPressed" | "dashPressed" | "powerPressed" | "movePressed">)[][] = [];
  /** dove crede che sia l'avversario (con "Invisibile" smette di aggiornarlo) */
  private seenX: number | null = null;
  private hidden = false;
  private subDone = false;
  private jumpShot = false;

  constructor(
    readonly side: Side,
    level: Level,
    seed: number,
  ) {
    this.p = LEVELS[level];
    this.rng = new Rng(seed);
  }

  input(m: Match): Input {
    const dt = CONFIG.step;
    const me = m.players[this.side];
    const o = m.players[other(this.side)];
    const out: Input = { ...NO_INPUT };
    this.think -= dt;
    this.jumpHold = Math.max(0, this.jumpHold - dt);
    // "Invisibile": non vede più dove sei (resta l'ultima posizione vista)
    const hidden = (o.fx.invisible ?? 0) > 0;
    if (!hidden || this.seenX === null) this.seenX = o.x;
    this.hidden = hidden;
    // cambio: nei secondi dopo un canestro, se il suo giocatore è stanco
    if (m.state === "score" && !this.subDone) {
      this.subDone = true;
      const t = m.teams[this.side];
      let best = t.active;
      t.energy.forEach((e, i) => {
        if (e > t.energy[best] + 20) best = i;
      });
      if (best !== t.active && t.energy[t.active] < 50) out.subTo = best;
    }
    if (m.state !== "score") this.subDone = false;

    // nuovo possesso: nuovo piano, e i tasti in coda non valgono più (una rubata diventerebbe un tiro)
    if (m.owner !== this.owner) {
      this.owner = m.owner;
      this.plan = null;
      this.queue.length = 0;
    }
    // sequenze già decise (es. scatto e poi salto): un tasto per passo
    const next = this.queue.shift();
    if (next) for (const k of next) out[k] = true;

    if (m.state === "play" && this.think <= 0) {
      this.think = this.p.react * this.rng.range(0.7, 1.3);
      this.decide(m, me, o);
    }

    if (this.moveTo !== null) {
      out.left = this.moveTo < me.x - 14;
      out.right = this.moveTo > me.x + 14;
    }
    out.jump = this.jumpHold > 0 || !!out.jumpPressed;
    // saltato con la palla per tirare "a mano": tira in cima al salto
    if (me.grounded) this.jumpShot = false;
    if (this.jumpShot && m.hasBall(me) && !me.grounded && !me.shootPending && !me.dunk && me.vy > -110) {
      out.handPressed = true;
      this.jumpShot = false;
    }
    return out;
  }

  private press(...keys: ("jumpPressed" | "handPressed" | "dashPressed" | "powerPressed" | "movePressed")[][]) {
    this.queue.push(...keys);
  }

  private decide(m: Match, me: Player, o: Player) {
    const P = this.p;
    const rng = this.rng;
    const h = m.target(me);
    const mine = m.hoops[me.side];
    const toHoop: 1 | -1 = h.center > me.x ? 1 : -1;
    const ox = this.seenX ?? o.x;
    const energy = m.energy(me);
    if (rng.chance(P.sloppy)) {
      // esita: resta fermo un attimo
      this.moveTo = me.x;
      return;
    }
    this.useSpecials(m, me, o);

    if (m.hasBall(me)) {
      const dist = Math.abs(h.center - me.x);
      if (!this.plan) {
        const r = rng.next();
        const tired = energy < 35;
        this.plan = r < 0.4 ? "drive" : r < (tired ? 0.95 : 0.82) ? "mid" : "three";
        // tiro da 3: dalla propria metà, appena prima della linea di metà campo
        this.spot = this.plan === "three" ? Math.abs(h.center - MID) + rng.range(25, 110) : this.plan === "mid" ? rng.range(200, 520) : 0;
        this.manual = rng.chance(P.manual);
      }
      const between = (ox - me.x) * toHoop > 0;
      const gap = Math.abs(ox - me.x);
      const covered = between && gap < 120;
      const stalling = me.holdT > 5;

      if (this.plan === "drive") {
        this.moveTo = h.center - toHoop * 30;
        const clear = !between || gap > 230;
        if (dist < CONFIG.dunk.range * 0.92 && clear && rng.chance(P.dunk)) {
          // schiacciata: scatto verso il ferro e salto, oppure due tocchi su "mano"
          if (me.dashCd <= 0 && energy >= 22) this.press(["dashPressed"], [], ["jumpPressed"]);
          else this.press(["handPressed"], [], [], ["handPressed"]);
          return;
        }
        // il difensore si muove: scatto per superarlo
        if (covered && Math.abs(o.vx) > 120 && me.dashCd <= 0 && energy > 25 && rng.chance(P.dash)) {
          this.press(["dashPressed"]);
          return;
        }
        if (covered && gap < 70 && rng.chance(0.3)) {
          this.plan = "mid";
          this.spot = Math.min(520, Math.max(dist + 40, 220));
        }
        if (stalling) this.shoot(me);
        return;
      }
      const spotX = h.center - toHoop * this.spot;
      this.moveTo = spotX;
      const there = Math.abs(spotX - me.x) < 40;
      if ((there && (!covered || rng.chance(0.25))) || stalling) this.shoot(me);
      else if (there && covered && me.dashCd <= 0 && energy > 30 && rng.chance(P.dash)) {
        // step-back: scatto all'indietro per prendersi spazio, poi tiro
        this.moveTo = me.x - toHoop * 160;
        this.press(["dashPressed"]);
      }
      return;
    }

    if (m.hasBall(o)) {
      // difesa: tra l'avversario e il canestro, un passo davanti
      const toMine = mine.center > ox ? 1 : -1;
      this.moveTo = ox + toMine * 70;
      const gap = Math.abs(o.x - me.x);
      // vicino al ferro: si mette a protezione dell'anello, pronto a saltare sulla schiacciata
      const danger = Math.abs(ox - mine.center) < CONFIG.dunk.range + 120;
      if (danger) this.moveTo = ox + toMine * Math.min(110, Math.max(40, Math.abs(ox - mine.center) * 0.5));
      if (danger && (o.dashT > 0 || o.sinceDash < 0.15) && me.grounded && rng.chance(P.block)) {
        this.jumpHold = 0.35;
        this.press(["jumpPressed"]);
        return;
      }
      const shooting = o.shootPending || !o.grounded || !!o.dunk;
      if (this.hidden) return;
      if (shooting && gap < 170 && me.grounded && rng.chance(P.block)) {
        this.jumpHold = 0.3;
        this.press(["jumpPressed"]);
        return;
      }
      // va verso il ferro in corsa: si prepara alla schiacciata
      if (Math.abs(o.x - mine.center) < CONFIG.dunk.range && o.dashT > 0 && me.grounded && rng.chance(P.block)) {
        this.moveTo = mine.center + mine.dir * 40;
        this.jumpHold = 0.3;
        this.press(["jumpPressed"]);
        return;
      }
      if (gap < 80 && o.grounded && me.grounded && me.stun <= 0 && rng.chance(P.steal)) this.press(["handPressed"]);
      return;
    }

    // palla libera: dove cadrà?
    const b = m.ball;
    const tFall = b.vy < 0 ? -b.vy / CONFIG.ball.gravity + 0.2 : 0.15;
    this.moveTo = b.x + b.vx * Math.min(0.6, tFall);
    const above = b.y < me.y - CONFIG.player.height - 20 && b.y > RIM_Y - 140 && Math.abs(b.x - me.x) < 110;
    const flyingShot = m.shot && m.shot.flying;
    if (above && me.grounded && !flyingShot) {
      this.jumpHold = 0.3;
      this.press(["jumpPressed"]);
    }
    if (b.y > FLOOR - 80 && Math.abs(b.x - me.x) < 50) this.moveTo = b.x;
  }

  /** superpotere della squadra e mossa personale, quando conviene */
  private useSpecials(m: Match, me: Player, o: Player) {
    const P = this.p;
    const rng = this.rng;
    const team = m.teams[this.side];
    const mine = m.hasBall(me);
    const theirs = m.hasBall(o);
    const myHoop = m.hoops[this.side];
    if (!team.powerUsed && m.state === "play" && rng.chance(P.special * 0.25)) {
      const nearMyHoop = Math.abs(o.x - myHoop.center) < 450;
      const want =
        team.power === "gelo" || team.power === "confusione" ? (theirs && nearMyHoop) || (mine && Math.abs(o.x - me.x) < 130) : team.power === "bomba" ? theirs && Math.abs(o.x - me.x) > 120 : mine && Math.abs(m.target(me).center - me.x) < 650;
      if (want) this.press(["powerPressed"]);
    }
    if (me.meter >= 1 && rng.chance(P.special * 0.3)) {
      const mv = me.char.move;
      const need = mv === "rock" || mv === "triple" || mv === "catapult" ? mine : mv === "miracle" ? theirs || !!m.shot?.flying : mv === "carry" || mv === "timeout" || mv === "seize" ? theirs || m.owner === -1 : true;
      if (need) this.press(["movePressed"]);
    }
  }

  private shoot(me: Player) {
    if (this.manual && me.grounded) {
      // salta e tira in cima al salto (il tiro "a mano" è più preciso)
      this.jumpHold = 0.4;
      this.jumpShot = true;
      this.press(["jumpPressed"]);
    } else this.press(["handPressed"]);
  }
}
