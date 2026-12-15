import { describe, expect, it } from "vitest";
import { BALL_GRAVITY, FLOOR, STEP } from "@/game/head-basket/config";
import { hoop, insideRim } from "@/game/head-basket/court";
import { Match } from "@/game/head-basket/match";
import { BallPhysics } from "@/game/head-basket/physics";
import { ik } from "@/game/head-basket/pose";
import { setSeed } from "@/game/head-basket/random";
import { ROSTER, charById } from "@/game/head-basket/roster";
import { AIM_Y, apexFor, solveArc } from "@/game/head-basket/shooting";

describe("Head Basket: scheletro", () => {
  it("la cinematica inversa rispetta la lunghezza di braccia e gambe", () => {
    const root = { x: 0, y: 0 };
    for (const target of [{ x: 30, y: 40 }, { x: -20, y: 50 }, { x: 200, y: 0 }]) {
      const { mid, end } = ik(root, target, 36, 35, -1);
      expect(Math.hypot(mid.x - root.x, mid.y - root.y)).toBeCloseTo(36, 3);
      const reach = Math.min(70.99, Math.hypot(target.x, target.y));
      expect(Math.hypot(end.x - mid.x, end.y - mid.y)).toBeCloseTo(35, 3);
      expect(Math.hypot(end.x, end.y)).toBeCloseTo(reach, 1);
    }
  });

  it("il ginocchio si piega in avanti", () => {
    const { mid } = ik({ x: 0, y: -60 }, { x: 0, y: 0 }, 36, 36, 1);
    expect(mid.x).toBeGreaterThan(0);
  });
});

describe("Head Basket: tiro", () => {
  it("la traiettoria passa dal punto mirato", () => {
    const plan = solveArc(300, 400, 1186, AIM_Y, apexFor(886, "jump"));
    const x = 300 + plan.vx * plan.time;
    const y = 400 + plan.vy * plan.time + 0.5 * BALL_GRAVITY * plan.time * plan.time;
    expect(x).toBeCloseTo(1186, 3);
    expect(y).toBeCloseTo(AIM_Y, 3);
  });

  it("un tiro senza errore entra, con la fisica vera del ferro", () => {
    for (const dist of [120, 300, 520]) {
      const ph = new BallPhysics();
      for (const s of [0, 1] as const) for (const part of ["head", "front", "back", "body"] as const) ph.moveCollider(s, part, -500, -500, 10, STEP, true);
      const h = hoop(1);
      const x = h.center - dist;
      const y = FLOOR - 200;
      const plan = solveArc(x, y, h.center, AIM_Y, apexFor(dist, "jump"));
      ph.release(x, y, plan.vx, plan.vy, plan.spin);
      let prev = ph.pos;
      let made = false;
      for (let i = 0; i < 600 && !made; i++) {
        ph.step(STEP);
        const cur = ph.pos;
        if (prev.y < h.y && cur.y >= h.y && insideRim(cur.x, h, 3)) made = true;
        prev = cur;
      }
      expect(made, `tiro da ${dist}`).toBe(true);
    }
  });
});

describe("Head Basket: partita", () => {
  it("computer contro computer: si segna e la partita finisce", () => {
    setSeed(42);
    const m = new Match(charById("matteo-mazzanti"), charById("andrea-maccaferri"), { cpu: [true, true], level: [2, 2], time: 25 });
    let t = 0;
    while (m.state !== "over" && t < 120) {
      m.update(STEP, [null, null]);
      t += STEP;
    }
    setSeed(null);
    expect(m.state).toBe("over");
    expect(m.players[0].score + m.players[1].score).toBeGreaterThan(0);
    expect(m.players[0].fga + m.players[1].fga).toBeGreaterThan(2);
  });

  it("tutti i personaggi hanno una mossa e un colore della pelle", () => {
    for (const c of ROSTER) {
      expect(c.move.length).toBeGreaterThan(0);
      expect(c.skin).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});
