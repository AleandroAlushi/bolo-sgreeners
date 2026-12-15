/**
 * Il computer: decide ogni tanto (più spesso ai livelli alti) cosa fare, come farebbe un giocatore
 * vero. In attacco sceglie fra penetrazione, tiro dalla media e da tre, usa crossover e step-back;
 * in difesa sta tra l'avversario e il canestro, prova a rubare, salta sui tiri, va a rimbalzo.
 */
import { ARC, FLOOR, RIM_Y, W } from "./config";
import { isThree } from "./court";
import type { Match } from "./match";
import { NO_INTENT, type Intent, type Player } from "./player";
import { chance, rand, range } from "./random";

export type Level = 0 | 1 | 2;

interface LevelParams {
  react: number;
  speed: number;
  steal: number;
  contest: number;
  /** salta e tira da solo in cima al salto (più preciso) */
  manual: number;
  special: number;
  cross: number;
  dunk: number;
}

const LEVELS: LevelParams[] = [
  { react: 0.3, speed: 0.78, steal: 0.08, contest: 0.25, manual: 0, special: 0.3, cross: 0.08, dunk: 0.35 },
  { react: 0.16, speed: 0.92, steal: 0.15, contest: 0.5, manual: 0.5, special: 0.7, cross: 0.2, dunk: 0.7 },
  { react: 0.08, speed: 1, steal: 0.25, contest: 0.75, manual: 0.9, special: 1, cross: 0.35, dunk: 0.8 },
];

type Plan = "drive" | "pull" | "three";

export function cpuIntent(m: Match, p: Player, dt: number, level: Level): Intent {
  const L = LEVELS[level];
  const ai = p.ai as {
    think?: number;
    plan?: Plan;
    spot?: number;
    manual?: boolean;
    jumpT?: number;
    out?: Intent;
    moveTo?: number;
    owner?: number;
    withBall?: boolean;
  };
  ai.think = (ai.think ?? 0) - dt;
  ai.jumpT = Math.max(0, (ai.jumpT ?? 0) - dt);
  const o = m.opp(p);
  const mineHoop = m.attackHoop(o);
  const theirHoop = m.attackHoop(p);
  const toward: 1 | -1 = theirHoop.center > p.x ? 1 : -1;
  const pirate = p.def.special === "triple";
  const hasBall = m.hasBall(p);

  // nuovo possesso: nuovo piano
  if (ai.owner !== m.owner) {
    ai.owner = m.owner;
    ai.plan = undefined;
  }

  let out: Intent = ai.out ?? { ...NO_INTENT };
  if (ai.think <= 0) {
    ai.think = L.react * range(0.7, 1.3);
    out = { ...NO_INTENT };
    const go = (x: number, slack = 16) => {
      ai.moveTo = Math.max(60, Math.min(W - 60, x));
      out.left = ai.moveTo < p.x - slack;
      out.right = ai.moveTo > p.x + slack;
    };

    if (hasBall) {
      if (!ai.plan) {
        const r = rand();
        ai.plan = pirate ? "three" : r < 0.45 ? "drive" : r < 0.78 ? "pull" : "three";
        ai.spot = ai.plan === "three" ? ARC + range(25, 110) : ai.plan === "pull" ? range(210, 360) : 0;
        ai.manual = chance(L.manual);
      }
      const dist = Math.abs(theirHoop.center - p.x);
      const spotX = theirHoop.center - toward * (ai.spot ?? 0);
      const dx = o.x - p.x;
      const inFront = dx * toward > 0 && Math.abs(dx) < 120 && o.grounded && !o.disabled;
      const hurry = p.holdT > 5.5;

      if (ai.plan === "drive") {
        go(theirHoop.center - toward * 40);
        if (inFront && p.grounded && chance(L.cross)) out.dash = toward;
        // vicino al ferro: salta per schiacciare, oppure terzo tempo
        // in corsa verso il ferro: salto per schiacciare (anche sopra il difensore, se è basso)
        const over = inFront && Math.abs(dx) > 60 && chance(0.5);
        if (p.grounded && dist < 250 && dist > 110 && Math.abs(p.vx) > 250 && chance(L.dunk) && (!inFront || over)) {
          out.jump = true;
          ai.jumpT = 0.3;
        } else if (p.grounded && dist < 175) out.shoot = true;
        if (inFront && Math.abs(dx) < 70 && chance(0.25)) {
          ai.plan = "pull";
          ai.spot = Math.max(dist + 30, 200);
        }
      } else {
        go(spotX);
        const there = Math.abs(spotX - p.x) < 40 || (ai.plan === "three" && isThree(p.x, theirHoop.side) && Math.abs(spotX - p.x) < 120);
        if (inFront && Math.abs(dx) < 90 && p.grounded && chance(L.cross * 0.8) && ai.plan === "pull") out.dash = (-toward) as -1 | 1;
        // con il difensore in faccia aspetta, se c'è tempo: prima ci si libera
        const covered = inFront && Math.abs(dx) < 95 && p.holdT < 4.5 && rand() < 0.8;
        if (covered && p.grounded && there && chance(L.cross)) out.dash = (-toward) as -1 | 1;
        if ((there || hurry) && p.grounded && (!covered || hurry)) {
          if (ai.manual) {
            out.jump = true;
            ai.jumpT = 0.35;
          } else out.shoot = true;
        }
      }
      if (hurry && p.grounded && rand() < 0.5) out.shoot = true;
    } else if (m.hasBall(o)) {
      // difesa: tra l'avversario e il canestro, un passo davanti a lui
      const guard = o.x + (mineHoop.center - o.x) * 0.22;
      const minGap = 62 * Math.sign(mineHoop.center - o.x || 1);
      go(Math.abs(guard - o.x) < 62 ? o.x + minGap : guard, 10);
      const close = Math.abs(o.x - p.x) < 120;
      if (close && o.grounded && p.grounded && chance(L.steal)) out.shoot = true;
      // il tiratore salta o sta per schiacciare: salto a contestare
      if ((o.pending || !o.grounded || o.dunk) && Math.abs(o.x - p.x) < 180 && p.grounded && chance(L.contest)) {
        out.jump = true;
        ai.jumpT = 0.35;
      }
    } else {
      // pallone libero: dove cadrà?
      const b = m.physics.pos;
      const v = m.physics.vel;
      const tFall = v.y < 0 ? -v.y / 1750 + 0.25 : 0.2;
      go(b.x + v.x * Math.min(0.6, tFall));
      const above = b.y < p.y - 200 && b.y > RIM_Y - 120 && Math.abs(b.x - p.x) < 110;
      const shotLive = m.shot?.live;
      const ownShot = shotLive && m.shot!.side === p.side;
      // sul pallone che scende verso il ferro non si salta (sarebbe interferenza)
      const falling = shotLive && v.y > 0 && b.y < RIM_Y;
      if (above && p.grounded && !ownShot && !falling && (!shotLive || chance(L.contest * 0.7))) {
        out.jump = true;
        ai.jumpT = 0.3;
      }
      if (b.y > FLOOR - 90 && Math.abs(b.x - p.x) < 60) out.left = out.right = false;
    }

    // mossa speciale quando conviene
    if (p.meter >= 1 && chance(L.special * 0.5)) {
      const t = p.def.special;
      const need = t === "rock" || t === "triple" || t === "catapult" ? hasBall : t === "miracle" ? !!m.shot?.live || m.hasBall(o) : t === "carry" || t === "timeout" || t === "seize" ? m.hasBall(o) || m.owner === -1 : true;
      if (need) out.special = true;
    }
  } else {
    // tra una decisione e l'altra si continua verso la meta (senza tremolii)
    if (ai.moveTo !== undefined) {
      out.left = ai.moveTo < p.x - 14;
      out.right = ai.moveTo > p.x + 14;
    }
    out.shoot = false;
    out.special = false;
    out.dash = 0;
  }

  // salto tenuto per tutta la salita; in aria col pallone: tira in cima o schiaccia
  out.jump = (ai.jumpT ?? 0) > 0;
  if (out.jump && p.grounded) ai.withBall = hasBall;
  // preso al volo: atterra prima di tirare, a meno di essere sotto canestro (tap-in)
  const putback = Math.abs(theirHoop.center - p.x) < 150;
  if (hasBall && !p.grounded && !p.pending && !p.dunk && (ai.withBall || putback)) {
    if (!pirate && m.canDunk(p, theirHoop)) out.shoot = true;
    else if (p.vy > -140 && (ai.manual || ai.plan !== "drive")) out.shoot = true;
    else if (p.vy > -60) out.shoot = true;
  }
  // velocità ridotta ai livelli bassi: ogni tanto si "ferma a pensare"
  if (L.speed < 1 && rand() > L.speed + 0.15) out.left = out.right = false;

  ai.out = out;
  return { ...out };
}
