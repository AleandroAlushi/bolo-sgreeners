import { describe, expect, it } from "vitest";
import { blocked, buy, collect, courtOf, crowd, finish, freshSave, NO_COURT, NO_SKILL, pay, price, rulesFor, shopRate, shopReady, wear, type Save } from "@/game/tiro/career";
import { COURT, DISTANCES, ITEMS, PLACES, SKILLS } from "@/game/tiro/config";
import { repair } from "@/game/tiro/save";

const rich = (over: Partial<Save> = {}): Save => ({ ...freshSave(), paste: 1e6, giocatore: "teo", ...over });
const talent = { precisione: 3, raggio: 3, fuoco: 3, ricarica: 3 };

describe("miglioramenti", () => {
  it("ogni livello allarga la zona verde; le zone restano in ordine", () => {
    for (const place of PLACES) {
      let before = 0;
      for (let n = 0; n <= 5; n++) {
        const r = rulesFor({ talent }, { ...NO_SKILL, precisione: n, raggio: n }, place, { ...NO_COURT, tabellone: 2 }, []);
        for (const d of r.distances) {
          expect(d.buono).toBeGreaterThan(d.perfetto);
          expect(d.tempo - d.buono).toBeGreaterThan(0.3);
          expect(d.buono + (place.variante.vento ?? place.variante.oscilla ?? 0)).toBeLessThan(d.tempo * 0.34 + 0.09);
        }
        expect(r.distances[2].perfetto).toBeGreaterThan(before);
        before = r.distances[2].perfetto;
      }
    }
  });
  it("si paga, si sale di livello, e al massimo ci si ferma", () => {
    let s = rich();
    for (const c of COURT) for (let i = 0; i < 9; i++) s = buy(s, { kind: "parte", id: c.id }, 1);
    s = buy(s, { kind: "parte", id: "pubblico" }, 1);
    for (let i = 0; i < 9; i++) s = buy(s, { kind: "parte", id: "pubblico" }, 1);
    for (const c of COURT) {
      expect(courtOf(s)[c.id]).toBe(c.prezzi.length);
      expect(price(s, { kind: "parte", id: c.id })).toBeNull();
      expect(c.livelli.length).toBe(c.prezzi.length + 1);
    }
    for (const k of SKILLS) for (let i = 0; i < 9; i++) s = buy(s, { kind: "abilita", id: k.id }, 1);
    expect(Object.values(s.giocatori.teo)).toEqual([5, 5, 5, 5]);
  });
  it("senza paste non si compra niente", () => {
    const s = { ...freshSave(), giocatore: "teo" };
    expect(buy(s, { kind: "parte", id: "retina" }, 1)).toBe(s);
  });
  it("i campetti si aprono in ordine", () => {
    const s = rich();
    expect(blocked(s, { kind: "campetto", id: "itaca" })).toBeTruthy();
    expect(buy(s, { kind: "campetto", id: "itaca" }, 1)).toBe(s);
    expect(buy(s, { kind: "campetto", id: "palestra" }, 1).campetto).toBe("palestra");
  });
  it("il pubblico ha bisogno delle tribune", () => {
    const s = buy(rich(), { kind: "parte", id: "pubblico" }, 1);
    expect(crowd(courtOf(s))).toBe(1);
    expect(blocked(s, { kind: "parte", id: "pubblico" })).toBeTruthy();
    expect(blocked(buy(s, { kind: "parte", id: "tribune" }, 1), { kind: "parte", id: "pubblico" })).toBeNull();
  });
  it("si indossa solo quello che si ha", () => {
    expect(wear(rich(), "corona").indossa.testa).toBe("niente");
    expect(buy(rich(), { kind: "oggetto", id: "corona" }, 1).indossa.testa).toBe("corona");
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
  });
});

describe("paste", () => {
  const b = { distance: DISTANCES[2], grade: "buono" as const, made: true, hot: false, streak: 1 };
  it("lontano, perfetto, fuoco, pubblico e campetto rendono di più", () => {
    const base = pay(b, PLACES[0], NO_COURT, []);
    expect(pay({ ...b, made: false }, PLACES[0], NO_COURT, [])).toBe(0);
    expect(base).toBeGreaterThan(pay({ ...b, distance: DISTANCES[0] }, PLACES[0], NO_COURT, []));
    expect(pay({ ...b, grade: "perfetto" }, PLACES[0], NO_COURT, [])).toBeGreaterThan(base);
    expect(pay({ ...b, hot: true }, PLACES[0], NO_COURT, [])).toBe(base * 2);
    expect(pay(b, PLACES[0], { ...NO_COURT, tribune: 3, pubblico: 4 }, [])).toBeGreaterThan(base);
    expect(pay(b, PLACES[4], NO_COURT, [])).toBeGreaterThan(base * 2);
    expect(pay({ ...b, streak: 5 }, PLACES[0], NO_COURT, [])).toBeGreaterThan(base);
  });
  it("il negozio lavora da solo, fino al massimo", () => {
    const h = 3_600_000;
    let s = buy(rich(), { kind: "negozio", id: "sciarpe" }, 1000);
    expect(shopReady(s, 1000)).toBe(0);
    expect(shopReady(s, 1000 + 2 * h)).toBe(16);
    expect(shopReady(s, 1000 + 500 * h)).toBe(80);
    expect(shopReady(s, 0)).toBe(0);
    const before = s.paste;
    s = collect(s, 1000 + 2 * h);
    expect(s.paste).toBe(before + 16);
    expect(shopReady(s, 1000 + 2 * h)).toBe(0);
    // comprando un articolo nuovo non si perde quello già guadagnato
    const cost = price(s, { kind: "negozio", id: "spille" })!;
    const t = buy(s, { kind: "negozio", id: "spille" }, 1000 + 4 * h);
    expect(t.paste).toBe(s.paste - cost + 16);
    expect(shopRate(t)).toBe(11);
  });
  it("la fine della partita incassa e segna il record", () => {
    const { save, record } = finish(freshSave(), { paste: 40, shots: 20, made: 12, perfect: 3, best: 5 });
    expect([save.paste, record, save.numeri.record.cortile]).toEqual([40, true, 40]);
    expect(finish(save, { paste: 40, shots: 1, made: 1, perfect: 0, best: 1 }).record).toBe(false);
  });
});

describe("salvataggio", () => {
  it("quello rovinato non blocca il gioco", () => {
    for (const bad of [null, 3, "x", [], { paste: "tante", aperti: 7, oggetti: ["boh", "corona"], campetto: "luna", indossa: { testa: "melma" }, numeri: null }]) {
      const s = repair(bad);
      expect(s.paste).toBe(0);
      expect(s.campetto).toBe("cortile");
      expect(s.indossa.testa).toBe("niente");
    }
    const good = buy(rich(), { kind: "campetto", id: "palestra" }, 5);
    expect(repair(JSON.parse(JSON.stringify(good)))).toEqual(good);
  });
});
