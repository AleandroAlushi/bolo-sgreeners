import { describe, expect, it } from "vitest";
import { initialName, syllables } from "@/lib/domain/format";

describe("nomi nelle colonne strette", () => {
  it("accorcia il nome, non il cognome", () => {
    expect(initialName("Francesco Giordani")).toBe("F. Giordani");
    expect(initialName("Mario De Rossi")).toBe("M. De Rossi");
    expect(initialName("Chicco")).toBe("Chicco");
    expect(initialName("")).toBe("");
  });

  it("va a capo fra le sillabe", () => {
    const parts = (s: string) => syllables(s).split("­");
    expect(parts("Porretta")).toEqual(["Por", "ret", "ta"]);
    expect(parts("Jailbreakers")).toEqual(["Jail", "brea", "kers"]);
    expect(parts("Libertas")).toEqual(["Li", "ber", "tas"]);
    expect(parts("Zola Vice")).toEqual(["Zo", "la Vi", "ce"]);
  });
});
