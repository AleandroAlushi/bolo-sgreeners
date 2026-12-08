import { describe, expect, it } from "vitest";
import { careerPer, gameScore, lineEff, seasonPer } from "@/lib/domain/advanced";

const line = { points: 20, fgm: 8, fga: 15, ftm: 3, fta: 4, oreb: 2, dreb: 6, reb: 8, ast: 4, stl: 2, blk: 1, tov: 3, pf: 2 };

describe("efficiency e Game Score", () => {
  it("EFF come l'NBA", () => {
    // 20 + 8 + 4 + 2 + 1 - 7 - 1 - 3
    expect(lineEff(line)).toBe(24);
  });
  it("Game Score di Hollinger", () => {
    // 20 + 3.2 - 10.5 - 0.4 + 1.4 + 1.8 + 2 + 2.8 + 0.7 - 0.8 - 3
    expect(gameScore(line)).toBeCloseTo(17.2, 6);
  });
  it("voce mancante: niente valore", () => {
    expect(lineEff({ ...line, tov: null })).toBeNull();
    expect(gameScore({ ...line, oreb: null })).toBeNull();
  });
});

describe("PER Sgreeners", () => {
  const onMin = (id: string, minutes: number, s: Record<string, number>) => ({
    player_id: id,
    minutes,
    ...Object.fromEntries(Object.entries(s).map(([k, v]) => [`${k}_on_min`, v])),
  });
  const base = { points: 40, fgm: 16, fga: 35, fg3m: 2, ftm: 6, fta: 10, oreb: 4, dreb: 12, reb: 16, ast: 6, stl: 4, blk: 1, tov: 6, pf: 8 };
  it("due giocatori identici per minuto valgono entrambi 15", () => {
    const per = seasonPer([onMin("a", 100, base), onMin("b", 200, Object.fromEntries(Object.entries(base).map(([k, v]) => [k, v * 2])))]);
    expect(per.get("a")).toBeCloseTo(15, 6);
    expect(per.get("b")).toBeCloseTo(15, 6);
  });
  it("chi produce di più al minuto sta sopra 15, l'altro sotto; sotto i 60 minuti niente PER", () => {
    const better = Object.fromEntries(Object.entries(base).map(([k, v]) => [k, ["tov", "pf", "fga"].includes(k) ? v : v * 1.5]));
    const per = seasonPer([onMin("a", 100, base), onMin("b", 100, better), onMin("c", 30, base)]);
    expect(per.get("b")!).toBeGreaterThan(15);
    expect(per.get("a")!).toBeLessThan(15);
    expect(per.get("c")).toBeNull();
  });
  it("carriera: media pesata sui minuti", () => {
    expect(careerPer([{ per: 10, minutes: 100 }, { per: 20, minutes: 300 }, { per: null, minutes: 50 }])).toBeCloseTo(17.5, 6);
  });
});
