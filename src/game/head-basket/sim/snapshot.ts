/**
 * Fotografia della partita, per la sfida online: chi ospita la manda 20 volte al secondo e l'amico
 * la rimette nella sua copia della partita (che non simula niente, serve solo a disegnare).
 *
 * Si mandano solo i dati: i personaggi viaggiano come id e le posizioni "di prima" (px, py) le
 * calcola chi riceve, per far scorrere i movimenti tra una fotografia e l'altra.
 */
import { CHARACTERS } from "../characters";
import { makeHoop } from "./court";
import type { Match, Player } from "./match";
import type { Side } from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- dati che arrivano dalla rete
type Data = Record<string, any>;

function playerData(p: Player): Data {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- tolti apposta
  const { char, side, px, py, ...rest } = p;
  return rest;
}

/** `full`: anche chi è in panchina (serve a fine partita, per le statistiche) */
export function exportState(m: Match, full = false): Data {
  const { px, py, ...ball } = m.ball;
  void px;
  void py;
  return {
    tick: m.tick,
    state: m.state,
    stateT: m.stateT,
    time: m.time,
    golden: m.golden,
    buzzer: m.buzzer,
    clock: m.clock,
    winner: m.winner,
    lastScorer: m.lastScorer,
    owner: m.owner,
    shot: m.shot,
    extras: m.extras,
    rim: m.rimOpening,
    ball,
    teams: m.teams.map((t) => ({
      active: t.active,
      energy: t.energy,
      score: t.score,
      power: t.power,
      powerUsed: t.powerUsed,
      players: t.players.map((p, k) => (full || k === t.active ? playerData(p) : null)),
    })),
  };
}

/** numeri arrotondati a due decimali: i messaggi restano piccoli */
export function encodeState(s: Data) {
  return JSON.parse(JSON.stringify(s, (_k, v) => (typeof v === "number" && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v)));
}

export function importState(m: Match, s: Data) {
  m.tick = s.tick;
  m.state = s.state;
  m.stateT = s.stateT;
  m.time = s.time;
  m.golden = s.golden;
  m.buzzer = s.buzzer;
  m.clock = s.clock;
  m.winner = s.winner;
  m.lastScorer = s.lastScorer;
  m.owner = s.owner;
  m.shot = s.shot;
  m.extras = s.extras ?? [];
  Object.assign(m.ball, s.ball);
  for (const side of [0, 1] as Side[]) {
    const r = s.rim?.[side];
    if (typeof r === "number" && r !== m.rimOpening[side]) {
      m.rimOpening[side] = r;
      m.hoops[side] = makeHoop(side, r);
    }
    const t = m.teams[side];
    const d = s.teams?.[side];
    if (!d) continue;
    t.active = Math.max(0, Math.min(t.players.length - 1, d.active | 0));
    t.energy = d.energy;
    t.score = d.score;
    t.power = d.power;
    t.powerUsed = d.powerUsed;
    d.players?.forEach((pd: Data | null, k: number) => {
      if (pd && t.players[k]) Object.assign(t.players[k], pd);
    });
    m.players[side] = t.players[t.active];
  }
}

/** i personaggi della partita (id) sono validi? */
export function validTeam(ids: unknown): string[] | null {
  if (!Array.isArray(ids)) return null;
  const ok = ids.filter((id): id is string => typeof id === "string" && CHARACTERS.some((c) => c.id === id)).slice(0, 3);
  return ok.length >= 2 ? ok : null;
}
