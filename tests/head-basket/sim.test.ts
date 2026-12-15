import { describe, expect, it } from "vitest";
import { CHARACTERS, characterById } from "@/game/head-basket/characters";
import { BALL_R, CONFIG, DT, FLOOR, MID, RIM_Y } from "@/game/head-basket/config";
import { Cpu } from "@/game/head-basket/sim/ai";
import { stepBall, type Ball, type Contact } from "@/game/head-basket/sim/ball";
import { makeHoop, pointsFrom } from "@/game/head-basket/sim/court";
import { Match } from "@/game/head-basket/sim/match";
import { practicePct, zones } from "@/game/head-basket/sim/practice";
import { Rng } from "@/game/head-basket/sim/rng";
import { NO_INPUT, type Input } from "@/game/head-basket/sim/types";

const A = characterById("matteo-mazzanti");
const B = characterById("andrea-maccaferri");
const idle: [Input, Input] = [NO_INPUT, NO_INPUT];

/** partita già in gioco, senza palla a due */
function playing(seed = 1) {
  const m = new Match({ teams: [[A], [B]], seed });
  while (m.state === "tipoff") m.step(idle);
  // i giocatori lontani dalla palla e dai canestri
  m.players[0].x = MID - 300;
  m.players[1].x = MID + 300;
  return m;
}

/** palla che cade nel canestro di destra (attaccato dalla squadra 0), come tiro della squadra 0 */
function dropInRightHoop(m: Match, pts: 2 | 3, kind: "jump" | "dunk" = "jump") {
  const h = m.hoops[1];
  m.owner = -1;
  m.shot = { side: 0, pts, kind, t: 0.5, flying: true, touchedRim: false, touchedBoard: false };
  Object.assign(m.ball, { x: h.center, y: RIM_Y - 80, vx: 0, vy: 100 });
}

function run(m: Match, seconds: number, inputs: [Input, Input] = idle) {
  for (let i = 0; i < Math.round(seconds / DT) && m.state !== "over"; i++) m.step(inputs);
}

describe("Head Basket: canestro", () => {
  it("vale solo se la palla attraversa il ferro dall'alto", () => {
    const hoops = [makeHoop(0), makeHoop(1)];
    const h = hoops[1];
    const down: Ball = { x: h.center, y: RIM_Y - 60, vx: 0, vy: 50, px: 0, py: 0, angle: 0, spin: 0 };
    const up: Ball = { x: h.center, y: RIM_Y + 60, vx: 0, vy: -700, px: 0, py: 0, angle: 0, spin: 0 };
    const outDown: Contact[] = [];
    const outUp: Contact[] = [];
    for (let i = 0; i < 20; i++) stepBall(down, hoops, DT, outDown);
    for (let i = 0; i < 8; i++) stepBall(up, hoops, DT, outUp);
    expect(outDown.some((c) => c.kind === "through" && c.side === 1)).toBe(true);
    // salendo da sotto attraversa il piano del ferro, ma non conta
    expect(up.y).toBeLessThan(RIM_Y);
    expect(outUp.some((c) => c.kind === "through")).toBe(false);
  });

  it("la palla che sbatte su un bordo del ferro non conta", () => {
    const hoops = [makeHoop(0), makeHoop(1)];
    const b: Ball = { x: hoops[1].front, y: RIM_Y - 80, vx: 0, vy: 50, px: 0, py: 0, angle: 0, spin: 0 };
    const out: Contact[] = [];
    for (let i = 0; i < 30; i++) stepBall(b, hoops, DT, out);
    expect(out.some((c) => c.kind === "rim")).toBe(true);
    expect(out.some((c) => c.kind === "through")).toBe(false);
  });

  it("3 punti dalla propria metà campo, 2 oltre (conta dove stacca i piedi)", () => {
    expect(pointsFrom(MID - 1, 0)).toBe(3);
    expect(pointsFrom(MID + 1, 0)).toBe(2);
    expect(pointsFrom(MID + 1, 1)).toBe(3);
    expect(pointsFrom(MID - 1, 1)).toBe(2);
  });

  it("assegna i punti del tiro: 3, 2, e 2 per la schiacciata", () => {
    for (const [pts, kind] of [
      [3, "jump"],
      [2, "jump"],
      [2, "dunk"],
    ] as const) {
      const m = playing();
      dropInRightHoop(m, pts, kind);
      run(m, 0.6);
      expect(m.teams[0].score).toBe(pts);
      expect(m.state).toBe("score");
    }
  });

  it("dopo un canestro la palla va a chi l'ha subito, sotto il proprio canestro", () => {
    const m = playing();
    dropInRightHoop(m, 2);
    run(m, Math.max(CONFIG.match.afterScore, CONFIG.match.subWindow) + 0.3);
    expect(m.state).toBe("play");
    expect(m.owner).toBe(1);
    expect(Math.abs(m.players[1].x - m.hoops[1].center)).toBeLessThan(200);
  });
});

describe("Head Basket: sirena e golden basket", () => {
  it("un tiro già in volo alla sirena vale", () => {
    const m = playing();
    m.teams[1].score = 1;
    m.time = DT * 2;
    dropInRightHoop(m, 2);
    m.ball.y = RIM_Y - 200;
    run(m, 4);
    expect(m.teams[0].score).toBe(2);
    expect(m.state).toBe("over");
    expect(m.winner).toBe(0);
  });

  it("senza tiri in volo, alla sirena finisce subito", () => {
    const m = playing();
    m.teams[0].score = 5;
    m.time = DT * 2;
    run(m, 0.2);
    expect(m.state).toBe("over");
    expect(m.winner).toBe(0);
  });

  it("in parità si va al golden basket: chi segna per primo vince", () => {
    const m = playing();
    m.time = DT * 2;
    run(m, 0.1);
    expect(m.golden).toBe(true);
    expect(m.state).not.toBe("over");
    run(m, CONFIG.match.tipoffDelay + 0.1);
    m.players[0].x = MID - 300;
    m.players[1].x = MID + 300;
    dropInRightHoop(m, 2);
    run(m, Math.max(CONFIG.match.afterScore, CONFIG.match.subWindow) + 1);
    expect(m.state).toBe("over");
    expect(m.winner).toBe(0);
  });
});

describe("Head Basket: energia", () => {
  const e = (m: Match) => m.teams[0].energy[0];

  it("scatto: costa 5 (diviso la resistenza del personaggio)", () => {
    const m = playing();
    const before = e(m);
    m.step([{ ...NO_INPUT, dashPressed: true }, NO_INPUT]);
    expect(before - e(m)).toBeCloseTo(CONFIG.energy.costDash / A.energy - CONFIG.energy.regenCourt * A.energy * DT, 3);
  });

  it("tiro da 2 = 10, da 3 = 18", () => {
    for (const [x, cost] of [
      [MID + 200, CONFIG.energy.cost2],
      [MID - 100, CONFIG.energy.cost3],
    ] as const) {
      const m = playing();
      m.players[0].x = x;
      m.give(m.players[0]);
      m.players[0].immune = 0;
      const before = e(m);
      m.step([{ ...NO_INPUT, handPressed: true }, NO_INPUT]);
      run(m, 0.5);
      // durante il mezzo secondo ricarica un po': lo tolgo dal conto
      const spent = before - e(m) + CONFIG.energy.regenCourt * A.energy * (0.5 + DT);
      expect(spent).toBeCloseTo(cost / A.energy, 0);
    }
  });

  it("schiacciata = 15", () => {
    const m = playing();
    m.players[0].x = m.hoops[1].center - 200;
    m.give(m.players[0]);
    const before = e(m);
    m.step([{ ...NO_INPUT, handPressed: true }, NO_INPUT]);
    m.step([{ ...NO_INPUT, handPressed: true }, NO_INPUT]);
    expect(m.players[0].dunk).not.toBeNull();
    expect(before - e(m)).toBeCloseTo(CONFIG.energy.costDunk / A.energy, 0);
  });

  it("in panchina si recupera più che in campo", () => {
    const m = new Match({ teams: [[A, B], [B]], seed: 3 });
    m.teams[0].energy = [20, 20];
    run(m, 1);
    expect(m.teams[0].energy[1] - 20).toBeGreaterThan(m.teams[0].energy[0] - 20);
  });
});

describe("Head Basket: comandi e simulazione", () => {
  it("un salto premuto poco prima di atterrare non si perde (buffer)", () => {
    const m = playing();
    const p = m.players[0];
    m.step([{ ...NO_INPUT, jump: true, jumpPressed: true }, NO_INPUT]);
    expect(p.grounded).toBe(false);
    // aspetto fino a poco prima dell'atterraggio, poi premo di nuovo
    let i = 0;
    while (p.y < FLOOR - 4 && i++ < 200) m.step([{ ...NO_INPUT, jump: true }, NO_INPUT]);
    m.step([{ ...NO_INPUT, jump: true, jumpPressed: true }, NO_INPUT]);
    for (let k = 0; k < 4; k++) m.step([{ ...NO_INPUT, jump: true }, NO_INPUT]);
    expect(p.vy).toBeLessThan(0);
  });

  it("stesso seme e stessi comandi: stessa partita", () => {
    const play = () => {
      const m = new Match({ teams: [[A], [B]], seed: 42, duration: 20 });
      const cpus = [new Cpu(0, 1, 1), new Cpu(1, 1, 2)];
      while (m.state !== "over") m.step([cpus[0].input(m), cpus[1].input(m)]);
      return `${m.teams[0].score}-${m.teams[1].score}@${m.tick}`;
    };
    expect(play()).toBe(play());
  });

  it("tiri senza difensore vicini agli obiettivi (75% da 2, 50% da 3)", () => {
    const rng = new Rng(5);
    const z = zones();
    expect(practicePct(rng, z.two, 100, 1500)).toBeGreaterThan(0.68);
    expect(practicePct(rng, z.two, 100, 1500)).toBeLessThan(0.82);
    expect(practicePct(rng, z.three, 100, 1500)).toBeGreaterThan(0.42);
    expect(practicePct(rng, z.three, 100, 1500)).toBeLessThan(0.58);
  });

  it("tutti i personaggi sono giocabili in una partita breve", () => {
    for (const c of CHARACTERS.slice(0, 6)) {
      const m = new Match({ teams: [[c], [B]], seed: 9, duration: 10 });
      const cpus = [new Cpu(0, 2, 1), new Cpu(1, 2, 2)];
      while (m.state !== "over" && m.tick < 60 * 60) m.step([cpus[0].input(m), cpus[1].input(m)]);
      expect(m.state).toBe("over");
    }
    expect(BALL_R).toBe(22);
  });
});

describe("Head Basket: cambi e poteri", () => {
  const C = characterById("simone-trisolini");
  const team = (): [typeof A[], typeof A[]] => [
    [A, B, C],
    [B, C, A],
  ];

  it("il cambio vale solo nei secondi dopo un canestro", () => {
    const m = new Match({ teams: team(), seed: 5 });
    while (m.state === "tipoff") m.step(idle);
    m.step([{ ...NO_INPUT, subTo: 1 }, NO_INPUT]);
    expect(m.teams[0].active).toBe(0);
    m.players[0].x = MID - 300;
    m.players[1].x = MID + 300;
    dropInRightHoop(m, 2);
    run(m, 0.6);
    expect(m.state).toBe("score");
    m.step([{ ...NO_INPUT, subTo: 1 }, NO_INPUT]);
    expect(m.teams[0].active).toBe(1);
    expect(m.players[0].char.id).toBe(B.id);
  });

  it("il superpotere si usa una volta sola", () => {
    const m = new Match({ teams: team(), powers: ["gelo", "bomba"], seed: 5 });
    while (m.state === "tipoff") m.step(idle);
    m.step([{ ...NO_INPUT, powerPressed: true }, NO_INPUT]);
    expect(m.teams[0].powerUsed).toBe(true);
    expect(m.players[1].fx.frozen).toBeGreaterThan(1.3);
    // congelato: non si muove
    const x = m.players[1].x;
    run(m, 0.5, [NO_INPUT, { ...NO_INPUT, left: true }]);
    expect(m.players[1].x).toBeCloseTo(x, 0);
    // seconda volta: niente
    m.players[1].fx = {};
    m.step([{ ...NO_INPUT, powerPressed: true }, NO_INPUT]);
    expect(m.players[1].fx.frozen).toBeUndefined();
  });

  it("Confusione inverte sinistra e destra dell'avversario", () => {
    const m = new Match({ teams: team(), powers: ["confusione", "gelo"], seed: 5 });
    while (m.state === "tipoff") m.step(idle);
    m.step([{ ...NO_INPUT, powerPressed: true }, NO_INPUT]);
    const x = m.players[1].x;
    run(m, 0.4, [NO_INPUT, { ...NO_INPUT, right: true }]);
    expect(m.players[1].x).toBeLessThan(x);
  });

  it("la mossa personale si usa solo con la barra piena", () => {
    const m = new Match({ teams: team(), seed: 5 });
    while (m.state === "tipoff") m.step(idle);
    const p = m.players[0];
    p.meter = 0.5;
    m.step([{ ...NO_INPUT, movePressed: true }, NO_INPUT]);
    expect(p.meter).toBeGreaterThan(0.49);
    p.meter = 1;
    m.step([{ ...NO_INPUT, movePressed: true }, NO_INPUT]);
    expect(p.meter).toBeLessThan(0.1);
  });
});
