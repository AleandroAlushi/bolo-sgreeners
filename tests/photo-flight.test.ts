import { describe, expect, it } from "vitest";
import { Spring, contain, cover, flick, fly, rubber, type Origin } from "@/components/photo-flight";

const open = { x: 16, y: 180, w: 358, h: 447.5 };
const from: Origin = { photo: { x: 40, y: 500, w: 80, h: 100 }, window: { x: 40, y: 510, w: 80, h: 80 }, round: 40, lean: 0 };
const numbers = (s: string) => [...s.matchAll(/-?[\d.]+/g)].map((m) => Number(m[0]));

describe("la foto che si apre dal suo posto", () => {
  it("parte esattamente sopra quella piccola e arriva al suo riquadro", () => {
    // translate3d(x, y, 0) scale(s), attorno al centro del riquadro aperto
    const [, x, y, , s] = numbers(fly(open, from, 0).transform);
    expect(open.w * s).toBeCloseTo(80, 1);
    expect(open.x + open.w / 2 + x).toBeCloseTo(80, 1);
    expect(open.y + open.h / 2 + y).toBeCloseTo(550, 1);
    const end = fly(open, from, 1);
    expect(end.transform).toBe("translate3d(0.00px, 0.00px, 0) scale(1.0000)");
    expect(numbers(end.clip).slice(0, 4)).toEqual([0, 0, 0, 0]);
  });
  it("taglia i bordi come la figurina, tondino compreso", () => {
    const [top, right, bottom, left, round] = numbers(fly(open, from, 0).clip);
    const k = 80 / open.w;
    expect([top, right, bottom, left].map((v) => Math.round(v * k))).toEqual([10, 0, 10, 0]);
    expect(round * k).toBeCloseTo(40, 0);
  });
  it("tirata giù resta dov'è il dito, anche mentre comincia a chiudersi", () => {
    expect(numbers(fly(open, from, 1, 120, 0.9).transform)[2]).toBeCloseTo(120);
  });
  it("riempie e contiene senza deformare", () => {
    expect(contain(0.8, { x: 0, y: 0, w: 400, h: 400 })).toEqual({ x: 40, y: 0, w: 320, h: 400 });
    expect(cover(0.8, { x: 0, y: 0, w: 400, h: 400 }, 0.5, 0)).toEqual({ x: 0, y: 0, w: 400, h: 500 });
  });
});

describe("il dito", () => {
  it("oltre l'ultima foto segue sempre meno e non scappa mai", () => {
    expect(rubber(40, 390)).toBeGreaterThan(15);
    expect(rubber(40, 390)).toBeLessThan(40);
    expect(rubber(5000, 390)).toBeLessThan(390);
    expect(rubber(-80, 390)).toBeCloseTo(-rubber(80, 390));
  });
  it("cambia foto con un gesto svelto o se si è andati lontano, non se si torna indietro", () => {
    expect(flick(-40, -0.8, 390)).toBe(-1);
    expect(flick(-200, 0, 390)).toBe(-1);
    expect(flick(-60, 0, 390)).toBe(0);
    expect(flick(-200, 0.6, 390)).toBe(0);
    expect(flick(-4, -2, 390)).toBe(0);
  });
  it("la molla arriva a destinazione e si può riprendere a metà", () => {
    const s = new Spring(0, 0.38);
    s.to = 1;
    for (let i = 0; i < 8; i++) s.step(1 / 60, 0.001);
    expect(s.x).toBeGreaterThan(0.3);
    const fast = s.v;
    s.to = 0;
    expect(s.v).toBe(fast);
    let n = 0;
    while (s.step(1 / 60, 0.001) && n++ < 200);
    expect(s.x).toBe(0);
    expect(n).toBeLessThan(60);
  });
});
