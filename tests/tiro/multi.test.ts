import { describe, expect, it } from "vitest";
import { canUse, computerHold, computerSpot, newBolo, play, SPOTS, type Bolo } from "@/game/tiro/bolo";
import { maxTotal, points, sequence, total } from "@/game/tiro/challenge";
import { COMPUTERS, DISTANCES } from "@/game/tiro/config";
import { judge, seeded } from "@/game/tiro/sim";

const S = { d: 1, a: 0 };
const run = (b: Bolo, ...made: boolean[]) => made.reduce((x, m, i) => play(x, x.target ?? SPOTS[i], m), b);

describe("BOLO", () => {
  it("chi segna obbliga l'altro a rifare lo stesso tiro", () => {
    const b = play(newBolo("BOLO"), S, true);
    expect([b.turn, b.leader, b.target]).toEqual([1, 0, S]);
  });
  it("chi non lo rifà prende una lettera, e comanda ancora il primo", () => {
    const b = run(newBolo("BOLO"), true, false);
    expect([b.letters, b.turn, b.target]).toEqual([[0, 1], 0, null]);
  });
  it("chi comanda e sbaglia passa il comando, senza lettere", () => {
    const b = run(newBolo("BOLO"), false);
    expect([b.letters, b.leader, b.turn]).toEqual([[0, 0], 1, 1]);
  });
  it("non si ripete lo stesso posto finché si comanda", () => {
    const b = play(play(newBolo("BOLO"), S, true), S, true);
    expect(canUse(b, S)).toBe(false);
    expect(play(b, S, true)).toBe(b);
    expect(canUse(play(b, { d: 0, a: 0 }, false), S)).toBe(true);
  });
  it("chi completa la parola perde", () => {
    const b = run(newBolo("BOLO"), true, false, true, false, true, false, true, false);
    expect([b.winner, b.letters]).toEqual([0, [0, 4]]);
    expect(play(b, S, true)).toBe(b);
  });
  it("il computer segna di più se è più forte, e le partite finiscono", () => {
    const rate = COMPUTERS.map((c) => {
      const r = seeded(4);
      let ok = 0;
      for (let i = 0; i < 2000; i++) {
        const d = DISTANCES[1 + (i % 2)];
        const g = judge(computerHold(c, d, r), d)!.grade;
        if (g === "perfetto" || g === "buono") ok++;
      }
      return ok / 2000;
    });
    expect(rate[0]).toBeGreaterThan(0.45);
    expect(rate[0]).toBeLessThan(rate[1]);
    expect(rate[1]).toBeLessThan(rate[2]);
    expect(rate[2]).toBeLessThan(0.98);
    const r = seeded(9);
    let b = newBolo("BOLO");
    let n = 0;
    while (b.winner === null && n++ < 3000) {
      const c = COMPUTERS[b.turn ? 1 : 0];
      const s = b.target ?? computerSpot(c, b, r);
      const g = judge(computerHold(c, DISTANCES[s.d], r), DISTANCES[s.d])!.grade;
      b = play(b, s, g === "perfetto" || g === "buono");
    }
    expect(b.winner).not.toBeNull();
    expect(n).toBeLessThan(200);
  });
});

describe("sfida", () => {
  it("stesso seme, stessi tiri; dieci, con le distanze giuste", () => {
    for (let s = 1; s < 400; s += 7) {
      const q = sequence(s);
      expect(q).toEqual(sequence(s));
      expect(q.map((x) => x.d).sort()).toEqual([0, 0, 1, 1, 1, 1, 2, 2, 2, 3]);
      expect(q.every((x) => x.a >= 0 && x.a < 5)).toBe(true);
    }
    expect(sequence(1)).not.toEqual(sequence(2));
    // campione fisso: la versione SQL deve dare lo stesso (tests del database)
    expect(sequence(123456)).toMatchInlineSnapshot(`
      [
        {
          "a": 1,
          "d": 1,
        },
        {
          "a": 0,
          "d": 3,
        },
        {
          "a": 0,
          "d": 1,
        },
        {
          "a": 0,
          "d": 1,
        },
        {
          "a": 0,
          "d": 2,
        },
        {
          "a": 0,
          "d": 0,
        },
        {
          "a": 0,
          "d": 2,
        },
        {
          "a": 0,
          "d": 0,
        },
        {
          "a": 4,
          "d": 1,
        },
        {
          "a": 4,
          "d": 2,
        },
      ]
    `);
  });
  it("i punti: perfetto doppio, fuori zero", () => {
    expect(points(2, 700)).toBe(10);
    expect(points(2, 640)).toBe(5);
    expect(points(2, 300)).toBe(0);
    const q = sequence(5);
    expect(total(5, q.map((s) => DISTANCES[s.d].tempo * 1000))).toBe(maxTotal(5));
  });
});
