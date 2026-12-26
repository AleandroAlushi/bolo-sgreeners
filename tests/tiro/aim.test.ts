import { describe, expect, it } from "vitest";
import { CONFIG, DISTANCES } from "@/game/tiro/config";
import { Match, type Shot } from "@/game/tiro/match";
import { aim, seeded, spot, zoneOf, type Swipe } from "@/game/tiro/sim";

const G = CONFIG.gesto;
/** ogni posto usato in partita, più volte */
const each = (run: (d: (typeof DISTANCES)[number], shoot: (s: Swipe, wide?: number) => ReturnType<typeof aim>, name: string) => void) => {
  for (const [i, a] of CONFIG.partita.posti)
    for (let k = 1; k <= 8; k++) {
      const d = DISTANCES[i];
      const p = spot(d, d.angoli[a]);
      run(d, (s, wide = 1) => aim([p[0] * 0.96, 2.35, p[2] * 0.96], d, s, wide, seeded(k)), `${d.id} ${d.angoli[a]} ${k}`);
    }
};

describe("tiro con il dito", () => {
  it("nel verde e dritto è sempre solo retina", () =>
    each((d, shoot, name) => {
      for (const [f, a] of [[0, 0], [G.verde * 0.99, G.gradi * 0.99], [-G.verde * 0.99, -G.gradi * 0.99]]) {
        const s = shoot({ force: d.forza + f, angle: a });
        expect([s.perfect, s.made, s.clean], name).toEqual([true, true, true]);
      }
    }));
  it("la forza perfetta non basta: se è storto non entra", () =>
    each((d, shoot, name) => {
      for (const a of [14, -14, 25]) expect(shoot({ force: d.forza, angle: a }).made, name).toBe(false);
    }));
  it("nel viola e dritto entra di tabellone", () => {
    let ok = 0;
    let all = 0;
    each((d, shoot) => {
      all++;
      const s = shoot({ force: d.forza + G.viola.sopra, angle: 0 });
      expect(s.perfect).toBe(false);
      if (s.made && s.bank) ok++;
    });
    expect(ok / all).toBeGreaterThan(0.9);
  });
  it("troppo corto o troppo lungo non entra", () =>
    each((d, shoot, name) => {
      expect(shoot({ force: d.forza - 0.2, angle: 0 }).made, name).toBe(false);
      expect(shoot({ force: d.forza + 0.32, angle: 0 }).made, name).toBe(false);
    }));
  it("le zone sulla barra non si toccano e ci stanno", () => {
    for (const d of DISTANCES) {
      expect(zoneOf(d.forza, d)).toBe("verde");
      expect(zoneOf(d.forza + G.viola.sopra, d)).toBe("viola");
      expect(zoneOf(d.forza + G.viola.sopra / 2, d)).toBe("lungo");
      expect(d.forza + G.viola.sopra + G.viola.mezza).toBeLessThan(0.95);
    }
  });
});

describe("partita uno contro uno", () => {
  const shot = (o: Partial<Shot> = {}): Shot => ({ who: 0, made: true, perfect: false, bank: false, lucky: false, hot: false, bonus: 0, ...o });
  it("i punti", () => {
    const m = new Match(seeded(1));
    expect(m.score(shot()).points).toBe(2);
    expect(m.score(shot({ perfect: true })).points).toBe(3);
    expect(m.score(shot({ bank: true, bonus: 6 })).points).toBe(6);
    expect(m.score(shot({ lucky: true })).points).toBe(4);
    expect(m.score(shot({ perfect: true, hot: true })).points).toBe(6);
    expect(m.score(shot({ made: false })).points).toBe(0);
    expect(m.score(shot({ who: 1 })).points).toBe(2);
    expect(m.points).toEqual([21, 2]);
  });
  it("il fuoco si accende segnando, poi si consuma; gli errori lo allontanano", () => {
    const m = new Match(seeded(1));
    m.score(shot({ perfect: true }));
    m.score(shot({ made: false }));
    const low = m.heat[0];
    m.score(shot({ perfect: true }));
    m.score(shot({ perfect: true }));
    m.score(shot({ perfect: true }));
    expect(low).toBeLessThan(0.2);
    expect(m.hot[0]).toBe(true);
    for (let t = 0; t < CONFIG.partita.fuoco.secondi + 0.5; t += 0.1) m.tick(0.1);
    expect(m.hot[0]).toBe(false);
  });
  it("il bonus del tabellone si accende, scade, e se lo prende uno solo", () => {
    const m = new Match(seeded(5));
    while (!m.bonus) m.tick(0.1);
    expect(CONFIG.partita.tabellone.valori).toContain(m.bonus);
    m.score(shot({ bank: true, bonus: m.bonus }));
    expect(m.bonus).toBe(0);
    while (!m.bonus && m.left > 7) m.tick(0.1);
    for (let t = 0; t < CONFIG.partita.tabellone.dura + 0.2; t += 0.1) m.tick(0.1);
    expect(m.bonus).toBe(0);
  });
});
