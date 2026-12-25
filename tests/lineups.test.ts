import { describe, expect, it } from "vitest";
import { onCourtOrder } from "@/lib/domain/lineups";

describe("onCourtOrder", () => {
  it("va dal playmaker al centro, a pari ruolo prima chi ha fatto meglio", () => {
    const p = (id: string, role: string | null, score: number) => ({ id, role, score });
    const out = onCourtOrder([p("c1", "Centro", 4), p("play", "Playmaker", 2), p("c2", "Centro", 9), p("ala", "Ala piccola", 1), p("gua", "Guardia", 3)]);
    expect(out.map((x) => x.id)).toEqual(["play", "gua", "ala", "c2", "c1"]);
  });
});
