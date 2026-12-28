import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { sub, type V3 } from "../src/components/scene/gl";
import { Skeleton, type Pose } from "../src/components/scene/people-rig";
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
const calm: Pose = { crouch: 0, lean: 0, twist: 0, tilt: 0, walk: { phase: 0, size: 0 }, hands: [null, null], reach: 0, rope: 0, grip: [0, 0], look: { side: 0, up: 0 }, slope: [0, 0, 0] };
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
