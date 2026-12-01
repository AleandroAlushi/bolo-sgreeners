import { beforeEach, describe, expect, it } from "vitest";
import { playedSeconds, readBackup, writeBackup, type LiveBackup } from "../src/lib/live/backup";

// localStorage finto (i test girano in Node)
class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

const game = { period: 1, periods: 4, period_seconds: 600, clock_remaining: 600, status: "live" };
const backup = (gameId: string, events = 3): LiveBackup => ({
  v: 1,
  gameId,
  matchId: "m",
  opponentName: "Borgo Boars",
  savedAt: new Date().toISOString(),
  game,
  roster: [],
  events: Array.from({ length: events }, (_, i) => ({ id: `${gameId}-${i}`, n: i + 1, period: 1, clock: 600 - i, team: "own", player_id: null, kind: "2pt", made: true })),
});

describe("copia di sicurezza della diretta", () => {
  beforeEach(() => {
    (globalThis as { localStorage?: unknown }).localStorage = new MemoryStorage();
  });

  it("conta i secondi di gioco, supplementari compresi", () => {
    expect(playedSeconds({ period: 1, periods: 4, period_seconds: 600 }, 600)).toBe(0);
    expect(playedSeconds({ period: 1, periods: 4, period_seconds: 600 }, 480)).toBe(120);
    expect(playedSeconds({ period: 4, periods: 4, period_seconds: 600 }, 0)).toBe(2400);
    // primo supplementare da 5 minuti, a 1 minuto dalla fine
    expect(playedSeconds({ period: 5, periods: 4, period_seconds: 600 }, 60)).toBe(2400 + 240);
  });

  it("salva e rilegge la copia", () => {
    expect(writeBackup(backup("a", 5))).toBe(true);
    expect(readBackup("a")?.events).toHaveLength(5);
    expect(readBackup("x")).toBeNull();
  });

  it("tiene solo le ultime 5 partite", () => {
    for (const id of ["p1", "p2", "p3", "p4", "p5", "p6"]) writeBackup(backup(id));
    expect(readBackup("p1")).toBeNull();
    expect(readBackup("p2")).not.toBeNull();
    expect(readBackup("p6")).not.toBeNull();
  });

  it("riscrivere la stessa partita non ne fa sparire altre", () => {
    for (const id of ["p1", "p2", "p3", "p4", "p5"]) writeBackup(backup(id));
    writeBackup(backup("p1", 10));
    expect(readBackup("p1")?.events).toHaveLength(10);
    expect(readBackup("p2")).not.toBeNull();
  });
});
