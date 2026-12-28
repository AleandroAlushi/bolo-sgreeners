import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { cross, dot, norm, sub, type V3 } from "../src/components/scene/gl";
import { Skeleton, clapHands, type Pose } from "../src/components/scene/people-rig";
import { PEOPLE } from "../src/components/scene/people-list";

/** intestazione di un file delle persone (public/scene/persone) */
const head = (name: string) => {
  const b = readFileSync(`public/scene/persone/${name}.bin`);
  return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString());
};
const { bones, parent } = head("corpo") as { bones: string[]; parent: number[] };
const make = (slug: string) => {
  const p = head(slug) as { joints: number[]; tall: number };
  const rest = bones.map((_, i) => p.joints.slice(i * 3, i * 3 + 3) as V3);
  return { rest, tall: p.tall, body: new Skeleton({ bones, parent, rest }, p.tall) };
};
const calm: Pose = { crouch: 0, lean: 0, twist: 0, tilt: 0, walk: { phase: 0, size: 0 }, hands: [null, null], reach: 0, rope: 0, clap: 0, grip: [0, 0], look: { side: 0, up: 0 }, slope: [0, 0, 0] };
const far = (a: V3, b: V3) => Math.hypot(...sub(a, b));

describe("le persone del banner", () => {
  it("braccia e gambe non si allungano, in nessuna posa", () => {
    for (const slug of PEOPLE) {
      const { rest, body } = make(slug);
      const long = (a: string, b: string) => far(rest[bones.indexOf(a)], rest[bones.indexOf(b)]);
      for (const p of [
        calm,
        { ...calm, walk: { phase: 1.1, size: 1 } },
        { ...calm, crouch: 0.1, lean: -12, reach: 1, rope: 1, hands: [[0, 1.92, 0.3], [0, 1.2, 0.3]] as [V3, V3] },
        { ...calm, reach: 1, hands: [[0.4, 3, 0.1], [-0.4, 3, 0.1]] as [V3, V3] },
      ]) {
        body.pose(p);
        for (const [a, b] of [["upperarm", "lowerarm"], ["lowerarm", "hand"], ["thigh", "calf"], ["calf", "foot"]])
          for (const s of ["l", "r"]) expect(far(body.joint(`${a}_${s}`), body.joint(`${b}_${s}`))).toBeCloseTo(long(`${a}_${s}`, `${b}_${s}`), 3);
        expect(body.matrices.every(Number.isFinite)).toBe(true);
      }
    }
  });

  it("ognuno ha il suo viso, e capelli che il disegno riesce a contare", () => {
    for (const slug of PEOPLE) {
      const { strands } = head(slug) as { strands: [number, number] };
      expect(strands[0] * strands[1] * 2, slug).toBeLessThanOrEqual(65536);
      expect(existsSync(`public/scene/persone/${slug}.webp`), slug).toBe(true);
    }
  });

  it("applaudendo si toccano i palmi, non i dorsi", () => {
    for (const slug of PEOPLE) {
      const { body } = make(slug);
      const hand = (side: "l" | "r") => {
        const [wrist, index, pinky, middle] = ["hand", "index_01", "pinky_01", "middle_01"].map((b) => body.joint(`${b}_${side}`));
        // la perpendicolare al palmo, dalla parte in cui si chiudono le dita
        const palm = norm(cross(sub(pinky, wrist), sub(index, wrist)).map((v) => v * (side === "l" ? 1 : -1)) as V3);
        return { palm, up: norm(sub(middle, wrist)), centre: wrist.map((v, i) => (v + middle[i]) / 2) as V3 };
      };
      for (const open of [0, 0.1, 0.2]) {
        body.pose({ ...calm, reach: 1, clap: 1, hands: clapHands(open) });
        const [l, r] = [hand("l"), hand("r")];
        const between = norm(sub(r.centre, l.centre));
        expect(dot(l.palm, between)).toBeGreaterThan(0.85);
        expect(dot(r.palm, between)).toBeLessThan(-0.85);
        expect(l.up[1]).toBeGreaterThan(0.4);
        expect(r.up[1]).toBeGreaterThan(0.4);
        // chiuse si toccano (una mano è spessa circa cinque centimetri), aperte sono staccate
        expect(far(l.centre, r.centre)).toBeCloseTo(open * (body.k) + 0.048 * body.k, 1);
      }
    }
  });

  it("camminando il piede appoggiato resta fermo a terra", () => {
    const { body, rest } = make("matteo-mazzanti");
    const flat = rest[bones.indexOf("foot_l")][1];
    let before: number | null = null;
    // la strada fatta va insieme alla fase: un giro = body.stride
    for (let u = 0.12; u < 0.36; u += 0.02) {
      body.pose({ ...calm, walk: { phase: u * Math.PI * 2, size: 1 } });
      const [, y, z] = body.joint("foot_l");
      const onRoad = z + u * body.stride;
      expect(y).toBeCloseTo(flat, 2);
      if (before !== null) expect(Math.abs(onRoad - before)).toBeLessThan(0.004);
      before = onRoad;
    }
  });
});
