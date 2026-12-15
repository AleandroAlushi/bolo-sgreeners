/**
 * Tiro di prova, senza partita intorno: serve allo script di bilanciamento e ai test.
 * La squadra 0 tira verso il canestro di destra dal punto `x` (piedi), in cima al salto.
 */
import { BALL_R, CONFIG, DT, FLOOR } from "../config";
import { stepBall, type Ball, type Contact } from "./ball";
import { makeHoop } from "./court";
import type { Rng } from "./rng";
import { arcFor, shotError, solveShot } from "./shot";

const HOOPS = [makeHoop(0), makeHoop(1)];

export function practiceShot(rng: Rng, x: number, energy: number, pressure = 0): boolean {
  const h = HOOPS[1];
  const jump = CONFIG.player.jumpSpeed * CONFIG.shot.jumpFraction;
  const feetY = FLOOR - (jump * jump) / (2 * CONFIG.player.gravity);
  const bx = x + 14;
  const by = feetY - CONFIG.player.height - 6;
  const dist = Math.abs(h.center - x);
  const sigma = shotError({ dist, energy, pressure, apex: false });
  const plan = solveShot(bx, by, h.center + rng.gauss() * sigma, h.y, arcFor(dist));
  const b: Ball = { x: bx, y: by, vx: plan.vx, vy: plan.vy, px: bx, py: by, angle: 0, spin: -CONFIG.shot.backspin };
  const out: Contact[] = [];
  for (let i = 0; i < 400; i++) {
    stepBall(b, HOOPS, DT, out);
    if (out.some((c) => c.kind === "through" && c.side === 1)) return true;
    if (b.y > FLOOR - BALL_R - 1 && out.some((c) => c.kind === "floor")) return false;
  }
  return false;
}

/** fasce di distanza dal ferro: da 2 (metà campo avversaria) e da 3 (propria metà, fin dove si tira davvero) */
export function zones() {
  const c = HOOPS[1].center;
  const mid = CONFIG.world.mid;
  return { two: [120, c - mid - 10] as [number, number], three: [c - mid + 10, c - mid + 300] as [number, number], center: c };
}

export function practicePct(rng: Rng, zone: [number, number], energy: number, n: number) {
  let made = 0;
  const { center } = zones();
  for (let i = 0; i < n; i++) if (practiceShot(rng, center - rng.range(zone[0], zone[1]), energy)) made++;
  return made / n;
}
