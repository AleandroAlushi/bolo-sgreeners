/**
 * Lo stato della partita in un messaggio piccolo (sfida online) e, dall'altra parte, la vista che
 * si avvicina dolcemente alle posizioni ricevute (niente scatti tra un messaggio e l'altro).
 */
import type { Side } from "./court";
import type { GameEvent } from "./events";
import type { Match, MatchState } from "./match";
import { heldBallPos, type Fx } from "./player";
import type { Anim } from "./pose";
import type { Extra } from "./specials";
import { matchView, type PlayerView, type View } from "./view";

const r1 = (v: number) => Math.round(v);
const r2 = (v: number) => Math.round(v * 100) / 100;

export interface Snap {
  t: number;
  g: 0 | 1;
  st: MatchState;
  sm: number;
  p: unknown[][];
  b: number[];
  rw: [number, number];
  e: unknown[][];
  ev: GameEvent[];
}

export function makeSnap(m: Match, events: GameEvent[]): Snap {
  const v = matchView(m, () => false, true);
  const fx = (f: PlayerView["fx"]) => {
    const o: Record<string, number> = {};
    for (const [k, val] of Object.entries(f)) o[k] = Math.round((val ?? 0) * 10) / 10;
    return o;
  };
  return {
    t: r2(v.time),
    g: v.golden ? 1 : 0,
    st: v.state,
    sm: r2(v.slowmo),
    p: v.players.map((p) => [r1(p.x), r1(p.y), r1(p.vx), r1(p.vy), p.dir, p.grounded ? 1 : 0, p.anim, r2(p.animT), r2(p.runPhase), r2(p.crouch), r2(p.clock), r1(p.headR), fx(p.fx), r2(p.meter), p.score, p.armed ? 1 : 0, r2(p.holdT), p.ballHand, r2(p.cross)]),
    b: [r1(v.ball.x), r1(v.ball.y), r2(v.ball.angle), v.ball.owner, v.ball.shotPts, v.ball.rock ? 1 : 0],
    rw: v.rimWidth,
    e: v.extras.map((e) => [e.kind, r1(e.x), r1(e.y), e.dir, r1(e.vx), r1(e.vy), e.owner]),
    ev: events,
  };
}

/** la vista dell'amico: parte dalla prima istantanea e poi la segue */
export class GuestView {
  view: View | null = null;
  private target: { p: [number, number][]; b: [number, number] } | null = null;

  constructor(
    private ids: [string, string],
    private me: Side,
  ) {}

  apply(s: Snap) {
    const players = s.p.map((q, i) => {
      const [x, y, vx, vy, dir, g, anim, animT, runPhase, crouch, clock, headR, fx, meter, score, armed, holdT, ballHand, cross] = q as [number, number, number, number, 1 | -1, number, Anim, number, number, number, number, number, Partial<Record<Fx, number>>, number, number, number, number, 1 | -1, number];
      const old = this.view?.players[i];
      return {
        id: this.ids[i],
        side: i as Side,
        x: old ? old.x : x,
        y: old ? old.y : y,
        vx,
        vy,
        dir,
        grounded: !!g,
        anim,
        animT,
        runPhase,
        crouch,
        clock,
        headR,
        fx,
        meter,
        score,
        mine: i === this.me,
        cpu: false,
        armed: !!armed,
        holdT,
        ballHand,
        cross,
      } satisfies PlayerView;
    }) as [PlayerView, PlayerView];
    const [bx, by, angle, owner, shotPts, rock] = s.b;
    const oldBall = this.view?.ball;
    this.view = {
      state: s.st,
      time: s.t,
      golden: !!s.g,
      players,
      ball: { x: oldBall ? oldBall.x : bx, y: oldBall ? oldBall.y : by, angle, owner: owner as Side | -1, shotPts, rock: !!rock },
      rimWidth: s.rw,
      extras: s.e.map(([kind, x, y, dir, vx, vy, owner]) => ({ kind, x, y, dir, vx, vy, owner, life: 1, hitP: true, hitB: true }) as Extra),
      online: true,
      slowmo: s.sm,
    };
    this.target = { p: s.p.map((q) => [q[0] as number, q[1] as number]), b: [bx, by] };
  }

  /** tra un messaggio e l'altro: posizioni che scivolano verso quelle ricevute, animazioni che avanzano */
  step(dt: number) {
    const v = this.view;
    const T = this.target;
    if (!v || !T) return;
    const k = Math.min(1, dt * 16);
    const near = (a: number, b: number) => (Math.abs(a - b) > 220 ? b : a + (b - a) * k);
    v.players.forEach((p, i) => {
      p.x = near(p.x + p.vx * dt * 0.5, T.p[i][0]);
      p.y = near(p.y, T.p[i][1]);
      p.animT += dt;
      p.clock += dt;
      if (p.grounded) p.runPhase += (Math.abs(p.vx) * dt) / 17;
    });
    if (v.ball.owner !== -1) {
      // pallone in mano: si calcola qui dalla posa, così segue la mano senza ritardi
      const p = v.players[v.ball.owner];
      const b = heldBallPos({ ...p, airborne: !p.grounded, dunking: p.anim === "dunk" && !p.grounded });
      v.ball.x = b.x;
      v.ball.y = b.y;
    } else {
      v.ball.x = near(v.ball.x, T.b[0]);
      v.ball.y = near(v.ball.y, T.b[1]);
    }
  }
}
