import { describe, expect, it } from "vitest";
import { buildBracket, fixGroupPoints, groupLetter, pathAs, playoffFormat, quotientTotal, zoneOf } from "@/lib/domain/playoff";

const format = playoffFormat("2026-27", "pca-silver")!;
const group = (name: string, teams: string[], own?: string) => ({
  name,
  rows: teams.map((t, i) => ({ position: i + 1, name: t, logo: null, isOwn: t === own, played: 7 })),
});

describe("playoff PCA Silver", () => {
  it("fasce: 1-2 Super, 3-4 Top, 5-8 Middle, 9-10 Poule", () => {
    expect(zoneOf(format, 1)?.key).toBe("super");
    expect(zoneOf(format, 2)?.key).toBe("super");
    expect(zoneOf(format, 4)?.key).toBe("top");
    expect(zoneOf(format, 8)?.key).toBe("middle");
    expect(zoneOf(format, 10)?.key).toBe("poule");
    expect(zoneOf(null, 1)).toBeNull();
  });

  it("lettera del girone", () => {
    expect(groupLetter("Girone C")).toBe("C");
  });

  const groups = [
    group("Girone A", ["Sgreeners", "Jailbreakers", "Zola"], "Sgreeners"),
    group("Girone B", ["Bengals", "Futura"]),
    group("Girone C", ["Sasquatch", "Impro"]),
    group("Girone D", ["Imola", "Buono Burger"]),
  ];

  it("tabellone come nel 2025-26: A1-D2, B1-C2, C1-B2, D1-A2", () => {
    const b = buildBracket(format, groups);
    expect(b.quarters.map((q) => `${q.home?.name}-${q.away?.name}`)).toEqual([
      "Sgreeners-Buono Burger",
      "Bengals-Impro",
      "Sasquatch-Futura",
      "Imola-Jailbreakers",
    ]);
  });

  it("percorso da primi: quarti con D2, semifinale con D1 o A2, finale con il lato B/C", () => {
    const own = buildBracket(format, groups).own!;
    expect(own.seed).toBe("A1");
    expect(own.quarterOpponent?.name).toBe("Buono Burger");
    expect(own.semiOpponents.map((t) => t?.name)).toEqual(["Imola", "Jailbreakers"]);
    expect(own.finalOpponents.map((t) => t?.name)).toEqual(["Bengals", "Impro", "Sasquatch", "Futura"]);
  });

  it("ipotesi da secondi: quarti con D1, in semifinale chi vince A1 (ora Jailbreakers) - D2", () => {
    const p = pathAs(format, groups, 2)!;
    expect(p.seed).toBe("A2");
    expect(p.quarterOpponent?.name).toBe("Imola");
    expect(p.semiOpponents.map((t) => t?.name)).toEqual(["Jailbreakers", "Buono Burger"]);
  });

  it("fuori dalle prime due: nessun percorso Super Silver", () => {
    const b = buildBracket(format, [group("Girone A", ["X", "Y", "Sgreeners"], "Sgreeners"), ...groups.slice(1)]);
    expect(b.own).toBeNull();
  });
});

describe("punti fatti/subiti dai risultati (bug dei supplementari del CSI)", () => {
  const base = { wins: 1, losses: 0, ot_losses: 0, position: 1 };
  it("usa i risultati se ci sono tutte le partite e ricalcola il quoziente", () => {
    const { rows, changed } = fixGroupPoints(
      [{ ...base, csi_team_id: 1, played: 1, points: 3, points_for: 163, points_against: 162 }],
      [{ home_csi_team_id: 2, away_csi_team_id: 1, home_score: 84, away_score: 85 }],
    );
    expect(changed).toBe(true);
    expect(rows[0]).toMatchObject({ points_for: 85, points_against: 84, point_diff: 1 });
    expect(rows[0].quotient).toBeCloseTo(3 + 85 / 84, 6);
  });

  it("partite mancanti: restano i numeri del CSI", () => {
    const { rows, changed } = fixGroupPoints([{ ...base, csi_team_id: 1, played: 2, points: 6, points_for: 140, points_against: 100 }], [
      { home_csi_team_id: 1, away_csi_team_id: 2, home_score: 70, away_score: 50 },
    ]);
    expect(changed).toBe(false);
    expect(rows[0].points_for).toBe(140);
  });

  it("quoziente totale come il CSI: punti/partite + PF/PS", () => {
    expect(quotientTotal(18, 6, 435, 260)).toBeCloseTo(4.673, 3);
  });
});
