/**
 * Mosse speciali (le battute della squadra) e le cose che attraversano il campo: gatti, Maui,
 * l'onda di Simo, la scarica di Speedy.
 */
import { FLOOR, RIM_W, W } from "./config";
import { other, type Side } from "./court";
import type { Match } from "./match";
import { BAD_FX, type Player } from "./player";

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

export function triggerSpecial(m: Match, p: Player) {
  const o = m.opp(p);
  const ev = m.events;
  p.meter = 0;
  ev.banner(p.def.move + "!", 1.3, p.def.color);
  ev.sound("special");
  ev.shake(0.25);
  if (p.pose) ev.burst(p.pose.head.x, p.pose.head.y, p.def.color, 34, 460);
  const extra = (e: Omit<Extra, "owner" | "hitP" | "hitB" | "life" | "vx" | "vy" | "y"> & Partial<Extra>) =>
    m.extras.push({ owner: p.side, hitP: false, hitB: false, life: 6, vx: 0, vy: 0, y: FLOOR, ...e });

  switch (p.def.special) {
    case "miracle":
      p.fx.shield = 4.5;
      ev.sound("holy");
      break;
    case "cats":
      for (let i = 0; i < 4; i++) extra({ kind: "cat", dir: p.dir, x: (p.dir > 0 ? -40 : W + 40) - p.dir * i * 130 });
      ev.sound("cat");
      break;
    case "burn":
      o.fx.burn = 3.8;
      break;
    case "rush":
      p.fx.rush = 4;
      break;
    case "carry":
      if (m.hasBall(o)) {
        o.noPick = 1;
        m.give(p);
      } else if (m.owner === -1) m.give(p);
      p.fx.carry = 4;
      p.fx.speed = 4;
      if (p.pose) ev.burst(p.x, p.y - 80, "#00ccbc", 22);
      break;
    case "surf":
      p.fx.board = 3.5;
      extra({ kind: "wave", dir: p.dir, x: p.x });
      ev.sound("wave");
      break;
    case "doctor":
      for (const k of BAD_FX) delete p.fx[k];
      p.fx.speed = 5;
      o.fx.slow = 3.5;
      break;
    case "bike":
      p.fx.bike = 5;
      break;
    case "seize":
      p.meter = o.meter * 0.8;
      o.meter = 0;
      if (m.hasBall(o)) {
        o.noPick = 1;
        m.give(p);
      }
      o.fx.high = 4;
      o.fx.smoke = 4;
      ev.push({ k: "smoke", x: o.x, y: o.y, red: true });
      break;
    case "climb":
      p.fx.climb = 6;
      break;
    case "edict":
      p.fx.king = 6;
      o.fx.root = 1.9;
      o.fx.bow = 1.9;
      m.drop(o, p.dir * -200, -300);
      break;
    case "taser": {
      const sx = p.x + p.dir * 50;
      const sy = p.pose ? p.pose.frontArm.end.y : p.y - 100;
      const tx = o.pose ? o.pose.head.x : o.x;
      const ty = o.pose ? o.pose.head.y : o.y - 150;
      const d = Math.hypot(tx - sx, ty - sy) || 1;
      extra({ kind: "bolt", dir: p.dir, x: sx, y: sy, vx: ((tx - sx) / d) * 1250, vy: ((ty - sy) / d) * 1250, life: 1.2 });
      ev.push({ k: "smoke", x: p.x, y: p.y });
      ev.sound("zap");
      break;
    }
    case "slime":
      o.fx.slime = 5;
      break;
    case "shrink":
      o.fx.shrink = 6;
      break;
    case "timeout":
      ev.sound("whistle");
      o.fx.root = 2;
      if (m.hasBall(o)) {
        o.noPick = 1;
        m.give(p);
      }
      break;
    case "giant":
      p.fx.big = 6;
      ev.sound("boom");
      break;
    case "maui":
      extra({ kind: "maui", dir: p.dir, x: p.dir > 0 ? -60 : W + 60 });
      ev.sound("bark");
      break;
    case "fury":
      p.fx.rush = 4.5;
      o.fx.slow = 3.5;
      break;
    case "toxic":
      o.fx.smoke = 4.5;
      o.fx.slow = 3.5;
      ev.push({ k: "smoke", x: p.x, y: p.y });
      break;
    default:
      // masso, tripla e catapulta: valgono per il prossimo tiro
      p.armed = 7;
  }
}

export function updateExtras(m: Match, dt: number) {
  // effetti che cambiano il campo: muro sopra il canestro e ferro stretto del King
  for (const s of [0, 1] as Side[]) {
    const p = m.players[s];
    m.physics.setShield(s, p.has("shield"));
    m.physics.setRimWidth(s, p.has("king") ? 66 : RIM_W);
  }

  for (const e of m.extras) {
    const o = m.players[other(e.owner)];
    e.life -= dt;
    if (e.kind === "bolt") {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (o.pose && Math.hypot(e.x - o.pose.head.x, e.y - o.pose.head.y) < o.headR + 14) {
        m.drop(o, -o.dir * 150, -350);
        o.fx.root = 2.1;
        o.fx.zap = 2.1;
        e.life = 0;
        m.events.shake(0.35);
        m.events.sound("zap");
      }
      continue;
    }
    e.x += e.dir * (e.kind === "wave" ? 780 : e.kind === "maui" ? 700 : 620) * dt;
    const tall = e.kind === "wave";
    if (!e.hitP && Math.abs(e.x - o.x) < 50 && o.y > FLOOR - (tall ? 150 : 60)) {
      e.hitP = true;
      m.drop(o, -e.dir * 180, -450);
      o.vx = e.dir * (tall ? 800 : 280);
      o.vy = tall ? -480 : -430;
      o.grounded = false;
      o.fx.fall = tall ? 0.8 : 0.55;
      m.events.sound(e.kind === "maui" ? "bark" : e.kind === "cat" ? "cat" : "hit");
    }
    const b = m.physics.pos;
    if (!e.hitB && m.owner === -1 && !(m.shot && m.shot.live) && Math.abs(e.x - b.x) < 55 && b.y > FLOOR - (tall ? 230 : 100)) {
      e.hitB = true;
      m.physics.kick(e.dir * 420, -520);
    }
    // Maui porta via il pallone a chi lo subisce
    if (e.kind === "maui" && e.hitP && m.owner === -1 && !e.hitB && Math.abs(e.x - b.x) < 70) {
      e.hitB = true;
      m.physics.kick(e.dir * 500, -300);
    }
  }
  m.extras = m.extras.filter((e) => (e.kind === "bolt" ? e.life > 0 : e.dir > 0 ? e.x < W + 90 : e.x > -90));
}
