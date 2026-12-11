import { describe, expect, it } from "vitest";
import { lockedUntil, lockTime, STATS_LOCK_MINUTES } from "@/lib/live/stats-lock-shared";

describe("statistiche bloccate dopo la partita", () => {
  const end = "2026-12-11T21:47:00Z"; // 22:47 in Italia
  const t = (iso: string) => new Date(iso).getTime();

  it("bloccate per un'ora da Termina partita", () => {
    expect(STATS_LOCK_MINUTES).toBe(60);
    expect(lockedUntil(end, t("2026-12-11T21:50:00Z"))).toBe(t("2026-12-11T22:47:00Z"));
    expect(lockedUntil(end, t("2026-12-11T22:46:59Z"))).not.toBeNull();
  });

  it("libere dopo l'ora, o se la partita non è finita", () => {
    expect(lockedUntil(end, t("2026-12-11T22:47:00Z"))).toBeNull();
    expect(lockedUntil(null)).toBeNull();
    expect(lockedUntil(undefined)).toBeNull();
  });

  it("ora di sblocco nell'ora italiana", () => {
    expect(lockTime(t("2026-12-11T22:47:00Z"))).toBe("23:47");
  });
});
