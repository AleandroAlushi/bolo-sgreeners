import { describe, expect, it } from "vitest";
import { joinNames, withExtras, type PasteSlot } from "../src/lib/domain/paste";
import { pasteMessage } from "../src/lib/domain/paste-message";

const short = (id: string) => ({ "p:simo": "Simo", "p:giamma": "Giamma" })[id];

const slots: PasteSlot[] = [
  { personId: "p:simo", name: "Simone Venturi", day: "2027-01-21", target: "2027-01-21", done: false },
  { personId: "p:giamma", name: "Gianmarco Tomba", day: "2027-03-11", target: "2027-03-11", done: false },
];

describe("paste extra", () => {
  it("unisce i nomi", () => {
    expect(joinNames(["Simo"])).toBe("Simo");
    expect(joinNames(["Giamma", "Simo"])).toBe("Giamma e Simo");
    expect(joinNames(["Giamma", "Simo", "Teo"])).toBe("Giamma, Simo e Teo");
  });

  it("aggiunge le extra in ordine di giorno senza spostare i turni", () => {
    const all = withExtras(
      slots,
      [
        { id: "a", day: "2026-12-14", reason: "espulsione", personIds: ["p:simo"], done: false },
        { id: "b", day: "2027-01-21", reason: "tecnico ed espulsione", personIds: ["p:giamma", "p:simo"], done: true },
      ],
      short,
    );
    expect(all.map((s) => [s.day, s.name])).toEqual([
      ["2026-12-14", "Simo"],
      ["2027-01-21", "Simone Venturi"],
      ["2027-01-21", "Giamma e Simo"],
      ["2027-03-11", "Gianmarco Tomba"],
    ]);
    expect(all[2].extra?.reason).toBe("tecnico ed espulsione");
    expect(all[2].done).toBe(true);
  });

  it("compaiono nel messaggio WhatsApp con il motivo", () => {
    const all = withExtras(slots, [{ id: "a", day: "2026-12-14", reason: "espulsione", personIds: ["p:simo"], done: false }], short);
    const msg = pasteMessage({ season: "2026-27", slots: all, short: (id) => short(id) ?? "" });
    expect(msg).toContain("lun 14/12 · Simo _(extra: espulsione)_");
  });
});
