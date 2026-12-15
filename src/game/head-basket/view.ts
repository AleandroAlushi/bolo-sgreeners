/**
 * Quello che serve per disegnare una partita: lo prende dalla partita vera (chi gioca sul suo
 * dispositivo o chi ospita la sfida online) oppure dai messaggi dell'host (l'amico online).
 */
import type { Side } from "./court";
import type { Match, MatchState } from "./match";
import type { Fx } from "./player";
import type { Anim } from "./pose";
import type { Extra } from "./specials";

export interface PlayerView {
  id: string;
  side: Side;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: 1 | -1;
  grounded: boolean;
  anim: Anim;
  animT: number;
  runPhase: number;
  crouch: number;
  clock: number;
  headR: number;
  fx: Partial<Record<Fx, number>>;
  meter: number;
  score: number;
  /** "tu" nella sfida online, o il giocatore umano contro il computer */
  mine: boolean;
  cpu: boolean;
  armed: boolean;
  holdT: number;
  ballHand: 1 | -1;
  cross: number;
}

export interface BallView {
  x: number;
  y: number;
  angle: number;
  owner: Side | -1;
  /** tiro in volo: 2 o 3 punti (per la scia), 0 se non è un tiro */
  shotPts: number;
  rock: boolean;
}

export interface View {
  state: MatchState;
  time: number;
  golden: boolean;
  players: [PlayerView, PlayerView];
  ball: BallView;
  rimWidth: [number, number];
  extras: Extra[];
  /** sfida online: chi sono io (per le scritte "tu") */
  online: boolean;
  slowmo: number;
}

export function playerViews(m: Match, mine: (s: Side) => boolean): [PlayerView, PlayerView] {
  return m.players.map((p) => ({
    id: p.def.id,
    side: p.side,
    x: p.x,
    y: p.y,
    vx: p.vx,
    vy: p.vy,
    dir: p.dir,
    grounded: p.grounded,
    anim: p.anim,
    animT: p.animT,
    runPhase: p.runPhase,
    crouch: p.crouch,
    clock: p.clock,
    headR: p.headR,
    fx: p.fx,
    meter: p.meter,
    score: p.score,
    mine: mine(p.side),
    cpu: p.cpu,
    armed: p.armed > 0,
    holdT: p.holdT,
    ballHand: p.ballHand,
    cross: p.cross,
  })) as [PlayerView, PlayerView];
}

export function matchView(m: Match, mine: (s: Side) => boolean, online: boolean): View {
  const b = m.physics.pos;
  return {
    state: m.state,
    time: m.time,
    golden: m.golden,
    players: playerViews(m, mine),
    ball: {
      x: b.x,
      y: b.y,
      angle: m.physics.angle,
      owner: m.owner,
      shotPts: m.shot && m.owner === -1 ? m.shot.pts : 0,
      rock: !!(m.shot && m.shot.hard),
    },
    rimWidth: [m.physics.rimWidthOf(0), m.physics.rimWidthOf(1)],
    extras: m.extras,
    online,
    slowmo: m.slowmo,
  };
}
