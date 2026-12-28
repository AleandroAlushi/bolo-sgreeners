import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { STAGE, playBanner } from "@/components/scene/banner-game";
import { Cloth } from "@/components/scene/cloth";
import type { ClothView, HangPose } from "@/components/scene/cloth-gl";

/**
 * "Rivivi la partita": un canestro ogni due decimi di secondo. Il pallone deve restare in vista e il telo appeso,
 * senza strapparsi verso l'alto (succedeva: il pallone saliva a ogni canestro e si tirava dietro la stoffa).
 */
const [W, H] = [3.44, 1.98];
let frames: ((t: number) => void)[] = [];
beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (f: (t: number) => void) => frames.push(f));
  vi.stubGlobal("cancelAnimationFrame", () => {
    frames = [];
  });
});
afterEach(() => vi.unstubAllGlobals());

test("rivivendo la partita pallone e telo restano al loro posto", () => {
  const cloth = new Cloth({ width: W, height: H, nx: 45, ny: 27, pins: [], rail: 3, slack: 0.024, stiff: 0.2, bar: true });
  cloth.settle(50);
  const rect = (top: number, height: number) => ({ left: 0, top, width: 390, height, bottom: top + height, right: 390 });
  const style = { transform: "", opacity: "", setProperty() {} };
  const ball = { style, firstElementChild: { style }, parentElement: { getBoundingClientRect: () => rect(265, 54), clientWidth: 358 } };
  let pose: HangPose | null = null;
  const view = { draw: (_w: number, _h: number, _c: number, _r: boolean, p: HangPose) => (pose = p) } as unknown as ClothView;
  const game = playBanner({
    parts: { host: { getBoundingClientRect: () => rect(0, 284) } as unknown as HTMLElement, ball: ball as unknown as HTMLElement, shade: { style } as unknown as HTMLElement, horizon: () => 262 },
    cloth, view, crew: null, rod: 0.13, hook: 0.52, home: 0.42, calm: false, onCrack() {},
      onFall() {}, onFixed() {},
  });
  game.resize(0);
  let [ballTop, clothTop, clothSide, lift] = [-9, -9, 0, 0];
  for (let f = 0; f < 60 * 13; f++) {
    if (f % 12 === 0 && f < 60 * 11) {
      game.kick((f / 12) % 3 ? 0.42 : -0.42, 420);
      game.stir(0.35);
    }
    const now = frames;
    frames = [];
    now.forEach((run) => run((f + 1) * 16.7));
    if (!pose) continue;
    const [dx, dy, dz] = (pose as HangPose).dent;
    ballTop = Math.max(ballTop, dy);
    // dove il disegno mette ogni punto della stoffa (VS in cloth-gl.ts)
    for (let p = 0; p < cloth.pos.length; p += 3) {
      const [x, y, z] = [cloth.pos[p], cloth.pos[p + 1], cloth.pos[p + 2]];
      const t = Math.min(1, Math.max(0, (-z - 0.02) / 1.08));
      const k = dz * t * t * (3 - 2 * t);
      clothTop = Math.max(clothTop, y + (dy - y) * k);
      clothSide = Math.max(clothSide, Math.abs(x + (dx - x) * k));
      // l'orlo in basso, dritto sotto l'asta
      if (p >= cloth.pos.length - 45 * 3) lift = Math.max(lift, y + (dy - y) * k + H / 2);
    }
  }
  expect(ballTop, "il pallone esce dallo schermo").toBeLessThan(STAGE.top);
  expect(clothTop, "il telo sale sopra l'asta").toBeLessThan(H / 2 + 0.12);
  expect(clothSide, "il telo si allarga").toBeLessThan(W / 2 + 0.2);
  expect(lift, "l'orlo si solleva").toBeLessThan(0.5);
});
