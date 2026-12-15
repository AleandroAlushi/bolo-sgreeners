/**
 * Superpoteri (uno per squadra, da usare una volta a partita) e mosse personali (le battute della
 * squadra: una per personaggio, si usa quando la sua barra è piena). Qui ci sono anche le cose che
 * attraversano il campo (gatti, Maui, l'onda, la scarica) e gli effetti a tempo sui giocatori.
 */
import { FLOOR, RIM_Y, W } from "../config";
import { makeHoop, other } from "./court";
import type { Match, Player } from "./match";
import type { Side } from "./types";

export type Power = "gelo" | "bomba" | "invisibile" | "confusione";

export const POWERS: { id: Power; name: string; icon: string; text: string; color: string }[] = [
  { id: "gelo", name: "Gelo", icon: "🧊", text: "L'avversario resta chiuso in un cubo di ghiaccio per 1,5 secondi.", color: "#7fd8ff" },
  { id: "bomba", name: "Bomba", icon: "💣", text: "La palla esplode e sbalza via l'avversario, se è vicino.", color: "#ff6a3d" },
  { id: "invisibile", name: "Invisibile", icon: "👻", text: "Sparisci per 3 secondi: il computer non sa più dove sei.", color: "#c7b8ff" },
  { id: "confusione", name: "Confusione", icon: "🌀", text: "Sinistra e destra dell'avversario si invertono per 3 secondi.", color: "#f5c518" },
];

/** effetti a tempo sui giocatori (secondi che restano) */
export type Fx =
  // superpoteri
  | "frozen"
  | "invisible"
  | "confused"
  // mosse personali
  | "shield"
  | "burn"
  | "rush"
  | "carry"
  | "speed"
  | "slow"
  | "bike"
  | "board"
  | "high"
  | "smoke"
  | "climb"
  | "bow"
  | "zap"
  | "slime"
  | "shrink"
  | "big"
  | "king"
  | "root";

/** effetti che tolgono il controllo del giocatore */
export const STOP_FX: Fx[] = ["frozen", "root", "bow", "zap"];
/** effetti negativi (il dottore li toglie) */
export const BAD_FX: Fx[] = ["frozen", "confused", "burn", "slow", "high", "smoke", "bow", "zap", "slime", "shrink", "root"];

export interface Extra {
  kind: "cat" | "maui" | "wave" | "bolt";
  owner: Side;
  dir: 1 | -1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  hitP: boolean;
  hitB: boolean;
}

const has = (p: Player, f: Fx) => (p.fx[f] ?? 0) > 0;
export { has as hasFx };

/** superpotere della squadra di `p` */
export function activatePower(m: Match, p: Player) {
  const team = m.teams[p.side];
  if (team.powerUsed) return;
  team.powerUsed = true;
  const o = m.opp(p);
  const info = POWERS.find((q) => q.id === team.power)!;
  m.events.push({ k: "banner", text: `${info.icon} ${info.name.toUpperCase()}!`, color: info.color, big: true });
  m.events.push({ k: "power", side: p.side, color: info.color });
  switch (team.power) {
    case "gelo":
      o.fx.frozen = 1.5;
      m.events.push({ k: "sound", name: "freeze" });
      break;
    case "bomba": {
      // la palla esplode: chi è vicino (l'avversario) vola via e resta stordito
      const b = m.ball;
      m.events.push({ k: "explosion", x: b.x, y: b.y });
      m.events.push({ k: "sound", name: "boom" });
      m.events.push({ k: "shake", power: 0.7 });
      if (Math.hypot(o.x - b.x, o.y - 90 - b.y) < 300) m.knock(o, o.x >= b.x ? 1 : -1, 760, 1.5);
      if (m.owner === p.side) m.drop(p, 0, -620);
      break;
    }
    case "invisibile":
      p.fx.invisible = 3;
      m.events.push({ k: "sound", name: "poof" });
      m.events.push({ k: "smoke", x: p.x, y: p.y });
      break;
    case "confusione":
      o.fx.confused = 3;
      m.events.push({ k: "sound", name: "confuse" });
      break;
  }
}

/** mossa personale del personaggio in campo */
export function activateMove(m: Match, p: Player) {
  if (p.meter < 1) return;
  p.meter = 0;
  const o = m.opp(p);
  const ch = p.char;
  m.events.push({ k: "banner", text: `${ch.moveName.toUpperCase()}!`, color: ch.color, big: true });
  m.events.push({ k: "sound", name: "special" });
  m.events.push({ k: "burst", x: p.x, y: p.y - 140, color: ch.color, n: 30 });
  m.events.push({ k: "shake", power: 0.25 });
  const extra = (e: Partial<Extra> & Pick<Extra, "kind" | "x">) => m.extras.push({ owner: p.side, dir: p.dir, y: FLOOR, vx: 0, vy: 0, life: 6, hitP: false, hitB: false, ...e });
  const takeBall = () => {
    if (m.owner === o.side) {
      o.noPick = 1;
      m.give(p);
    } else if (m.owner === -1) m.give(p);
  };
  switch (ch.move) {
    case "miracle":
      p.fx.shield = 4.5;
      m.events.push({ k: "sound", name: "holy" });
      break;
    case "cats":
      for (let i = 0; i < 4; i++) extra({ kind: "cat", x: (p.dir > 0 ? -40 : W + 40) - p.dir * i * 130 });
      m.events.push({ k: "sound", name: "cat" });
      break;
    case "burn":
      o.fx.burn = 3.8;
      break;
    case "rush":
      p.fx.rush = 4;
      break;
    case "carry":
      takeBall();
      p.fx.carry = 4;
      p.fx.speed = 4;
      p.armed = "carry";
      break;
    case "surf":
      p.fx.board = 3.5;
      extra({ kind: "wave", x: p.x });
      m.events.push({ k: "sound", name: "wave" });
      break;
    case "doctor":
      for (const k of BAD_FX) delete p.fx[k];
      p.fx.speed = 5;
      o.fx.slow = 3.5;
      m.addEnergy(p, 25);
      break;
    case "bike":
      p.fx.bike = 5;
      break;
    case "seize":
      takeBall();
      m.addEnergy(o, -30);
      o.fx.high = 4;
      o.fx.smoke = 4;
      m.events.push({ k: "smoke", x: o.x, y: o.y, red: true });
      break;
    case "climb":
      p.fx.climb = 6;
      break;
    case "edict":
      p.fx.king = 6;
      o.fx.bow = 1.9;
      m.drop(o, p.dir * -200, -300);
      break;
    case "taser": {
      const sx = p.x + p.dir * 50;
      const sy = p.y - 110;
      const tx = o.x;
      const ty = o.y - 140;
      const d = Math.hypot(tx - sx, ty - sy) || 1;
      extra({ kind: "bolt", x: sx, y: sy, vx: ((tx - sx) / d) * 1300, vy: ((ty - sy) / d) * 1300, life: 1.2 });
      m.events.push({ k: "smoke", x: p.x, y: p.y });
      m.events.push({ k: "sound", name: "zap" });
      break;
    }
    case "slime":
      o.fx.slime = 5;
      break;
    case "shrink":
      o.fx.shrink = 6;
      break;
    case "timeout":
      m.events.push({ k: "sound", name: "whistle" });
      o.fx.root = 2;
      takeBall();
      break;
    case "giant":
      p.fx.big = 6;
      m.events.push({ k: "sound", name: "boom" });
      break;
    case "maui":
      extra({ kind: "maui", x: p.dir > 0 ? -60 : W + 60 });
      m.events.push({ k: "sound", name: "bark" });
      break;
    case "fury":
      p.fx.rush = 4.5;
      o.fx.slow = 3.5;
      break;
    case "toxic":
      o.fx.smoke = 4.5;
      o.fx.slow = 3.5;
      m.events.push({ k: "smoke", x: o.x, y: o.y });
      break;
    default:
      // masso, tripla e catapulta: valgono per il prossimo tiro
      p.armed = ch.move;
  }
}

/** effetti che cambiano il campo e cose che lo attraversano, a ogni passo */
export function updatePowers(m: Match, dt: number) {
  // ferro stretto del King (il canestro che difende)
  for (const s of [0, 1] as Side[]) {
    const want = has(m.players[s], "king") ? 62 : 90;
    if (m.rimOpening[s] !== want) {
      m.rimOpening[s] = want;
      m.hoops[s] = makeHoop(s, want);
    }
  }
  // carica e travolgi (stallone, bici)
  for (const p of m.players) {
    p.ramT = Math.max(0, p.ramT - dt);
    const o = m.opp(p);
    if ((has(p, "rush") || has(p, "bike")) && p.ramT <= 0 && Math.abs(p.x - o.x) < 70 && Math.abs(p.y - o.y) < 100 && !STOP_FX.some((f) => has(o, f))) {
      p.ramT = 1;
      m.knock(o, p.x < o.x ? 1 : -1, 820, 0.7);
    }
  }
  for (const e of m.extras) {
    const o = m.players[other(e.owner)];
    e.life -= dt;
    if (e.kind === "bolt") {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (Math.hypot(e.x - o.x, e.y - (o.y - 140)) < 60) {
        m.drop(o, -o.dir * 150, -350);
        o.fx.zap = 2.1;
        e.life = 0;
        m.events.push({ k: "shake", power: 0.35 });
        m.events.push({ k: "sound", name: "zap" });
      }
      continue;
    }
    e.x += e.dir * (e.kind === "wave" ? 820 : e.kind === "maui" ? 760 : 680) * dt;
    const tall = e.kind === "wave";
    if (!e.hitP && Math.abs(e.x - o.x) < 55 && o.y > FLOOR - (tall ? 160 : 70)) {
      e.hitP = true;
      m.knock(o, e.dir, tall ? 800 : 300, tall ? 0.8 : 0.55);
      m.events.push({ k: "sound", name: e.kind === "maui" ? "bark" : e.kind === "cat" ? "cat" : "wave" });
    }
    const b = m.ball;
    if (!e.hitB && m.owner === -1 && !(m.shot && m.shot.flying) && Math.abs(e.x - b.x) < 60 && b.y > FLOOR - (tall ? 240 : 110)) {
      e.hitB = true;
      b.vx = e.dir * (e.kind === "maui" ? 560 : 440);
      b.vy = -520;
    }
  }
  m.extras = m.extras.filter((e) => (e.kind === "bolt" ? e.life > 0 : e.dir > 0 ? e.x < W + 90 : e.x > -90));
}

/** "Miracolo divino": il canestro è sigillato, la palla rimbalza su una luce sopra il ferro */
export function sealed(m: Match, side: Side) {
  return has(m.players[side], "shield");
}

export const SHIELD_TOP = RIM_Y - 110;
