import { describe, expect, it } from "vitest";
import { leadersLineup, onCourtOrder, type CourtLineup, type CourtPlayer, averageLineups } from "@/lib/domain/lineups";
import type { StatDefinition, TotalsRow } from "@/lib/domain/stats";
import { staffPrint } from "@/lib/domain/squad";

describe("onCourtOrder", () => {
  it("va dal playmaker al centro, a pari ruolo prima chi ha fatto meglio", () => {
    const p = (id: string, role: string | null, score: number) => ({ id, role, score });
    const out = onCourtOrder([p("c1", "Centro", 4), p("play", "Playmaker", 2), p("c2", "Centro", 9), p("ala", "Ala piccola", 1), p("gua", "Guardia", 3)]);
    expect(out.map((x) => x.id)).toEqual(["play", "gua", "ala", "c2", "c1"]);
  });
});

describe("leadersLineup", () => {
  const p = (slug: string, value: string, unit: string): CourtPlayer => ({ slug, name: slug, role: null, value, score: 1, detail: `${value} ${unit} a partita, 8 partite`, photo: null });
  const l = (label: string, ...players: CourtPlayer[]): CourtLineup => ({ id: label, label, caption: "", players });

  it("prende il primo di ogni statistica e unisce chi ne guida due", () => {
    const out = leadersLineup([l("Punti", p("macca", "12", "punti"), p("teo", "8", "punti")), l("Rimbalzi", p("teo", "9", "rimbalzi")), l("Recuperi", p("macca", "2", "recuperi"))])!;
    expect(out.players.map((x) => x.slug)).toEqual(["macca", "teo"]);
    expect(out.players[0].leads).toEqual([{ value: "12", unit: "punti" }, { value: "2", unit: "recuperi" }]);
    expect(out.players[0].detail).toBe("12 punti, 2 recuperi a partita");
  });

  it("con un solo giocatore non serve", () => {
    expect(leadersLineup([l("Punti", p("macca", "12", "punti"))])).toBeNull();
  });
});

describe("staffPrint", () => {
  it("una parola per ruolo", () => {
    expect(["Allenatore", "Vice allenatore", "Dirigente accompagnatore", "Statistiche"].map(staffPrint)).toEqual(["Coach", "Vice", "Dirigente", "Stats"]);
  });
});

describe("i top 5 per media", () => {
  const def = { key: "ppg", label: "Media punti", kind: "per_game", column_name: "points", decimals: 1, higher_is_better: true, min_games: 2, min_minutes: 0, min_attempts: 0 } as unknown as StatDefinition;
  const row = (id: string, points: number, games: number) => ({ player_id: id, points, points_games: games, games }) as TotalsRow;
  const person = (id: string) => (id === "senza" ? null : { slug: id, name: id, role: null, photo: null });

  it("ordina per media, con la soglia delle classifiche, e salta chi non ha una scheda", () => {
    const [l] = averageLineups([def], [row("a", 20, 4), row("b", 30, 3), row("poche", 40, 1), row("senza", 90, 3)], person);
    expect(l.label).toBe("Punti");
    expect(l.players.map((p) => [p.slug, p.value])).toEqual([["b", "10,0"], ["a", "5,0"]]);
  });

  it("con un giocatore solo il campo non si mostra", () => {
    expect(averageLineups([def], [row("a", 20, 4)], person)).toEqual([]);
  });
});
