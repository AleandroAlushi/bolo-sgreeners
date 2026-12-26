import { describe, expect, it } from "vitest";
import { DISTANCES, METER } from "@/game/tiro/config";
import { judge, plan, seeded, spot } from "@/game/tiro/sim";

/** da dove parte il pallone: sopra la testa di chi tira, in salto */
const hands = (d: (typeof DISTANCES)[number], angle: number) => {
  const s = spot(d, angle);
  const k = 1 - 0.2 / d.metri;
  return [s[0] * k, 2.5, s[2] * k] as [number, number, number];
};
const each = (run: (d: (typeof DISTANCES)[number], angle: number, seed: number) => void) => {
  for (const d of DISTANCES) for (const a of d.angoli) for (let s = 1; s <= 12; s++) run(d, a, s);
};

describe("giudizio del tiro", () => {
  it("dipende solo da quando si lascia", () => {
    for (const d of DISTANCES) {
      expect(judge(d.tempo, d)?.grade).toBe("perfetto");
      expect(judge(d.tempo + d.perfetto - 0.001, d)?.grade).toBe("perfetto");
      expect(judge(d.tempo - (d.perfetto + d.buono) / 2, d)?.grade).toBe("buono");
      expect(judge(d.tempo - d.buono - 0.02, d)?.grade).toBe("presto");
      expect(judge(d.tempo + d.buono + 0.01, d)?.grade).toBe("tardi");
      // chi non lascia mai tira in ritardo
      expect(judge(9, d)?.grade).toBe("tardi");
      expect(d.tempo * METER).toBeGreaterThan(d.tempo + d.buono);
    }
  });
  it("sul filo decide al millesimo, senza errori di arrotondamento", () => {
    for (const d of DISTANCES)
      for (const s of [-1, 1]) {
        expect(judge((d.tempo * 1000 + s * d.buono * 1000) / 1000, d)?.grade).toBe("buono");
        expect(judge((d.tempo * 1000 + s * d.perfetto * 1000) / 1000, d)?.grade).toBe("perfetto");
      }
  });
  it("un tocco brevissimo è una finta", () => expect(judge(0.05, DISTANCES[0])).toBeNull());
  it("più si è lontani, più la zona è stretta", () => {
    for (let i = 1; i < DISTANCES.length; i++) {
      expect(DISTANCES[i].perfetto).toBeLessThan(DISTANCES[i - 1].perfetto);
      expect(DISTANCES[i].buono).toBeLessThan(DISTANCES[i - 1].buono);
    }
  });
});

describe("traiettoria", () => {
  it("perfetto: solo retina, da ogni posizione", () =>
    each((d, a, s) => {
      const p = plan(hands(d, a), "perfetto", 0, d, seeded(s));
      expect([p.made, p.clean], `${d.id} ${a} ${s}`).toEqual([true, true]);
    }));
  it("buono: entra sempre, a volte toccando il ferro", () => {
    let touched = 0;
    let all = 0;
    each((d, a, s) => {
      const p = plan(hands(d, a), "buono", (s % 2 ? 1 : -1) * d.buono * 0.9, d, seeded(s));
      expect(p.made, `${d.id} ${a} ${s}`).toBe(true);
      all++;
      if (!p.clean) touched++;
    });
    expect(touched / all).toBeGreaterThan(0.5);
  });
  it("presto o tardi: non entra mai", () =>
    each((d, a, s) => {
      for (const e of [0.02, 0.1, 0.2]) {
        expect(plan(hands(d, a), "presto", -d.buono - e, d, seeded(s)).made).toBe(false);
        expect(plan(hands(d, a), "tardi", d.buono + e, d, seeded(s)).made).toBe(false);
      }
    }));
  it("un errore di poco prende il ferro o il tabellone", () => {
    let hit = 0;
    let all = 0;
    each((d, a, s) => {
      all++;
      if (!plan(hands(d, a), s % 2 ? "presto" : "tardi", (s % 2 ? -1 : 1) * (d.buono + 0.015), d, seeded(s)).clean) hit++;
    });
    expect(hit / all).toBeGreaterThan(0.95);
  });
  it("stesso seme, stesso tiro", () => {
    const d = DISTANCES[2];
    expect(plan(hands(d, 34), "buono", 0.08, d, seeded(7))).toEqual(plan(hands(d, 34), "buono", 0.08, d, seeded(7)));
  });
});
