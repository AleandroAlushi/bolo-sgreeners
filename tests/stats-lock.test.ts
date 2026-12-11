import { describe, expect, it } from "vitest";
import { lockedUntil, STATS_LOCK_MAX_HOURS } from "@/lib/live/stats-lock-shared";

describe("statistiche bloccate dopo la partita", () => {
  const end = "2026-12-11T20:53:00Z";
  const t = (iso: string) => new Date(iso).getTime();

  it("bloccate da Termina partita finché non si sbloccano per tutti", () => {
    expect(STATS_LOCK_MAX_HOURS).toBe(24);
    expect(lockedUntil(end, null, t("2026-12-11T22:00:00Z"))).toBe(t("2026-12-12T20:53:00Z"));
    expect(lockedUntil(end, undefined, t("2026-12-12T20:52:59Z"))).not.toBeNull();
  });

  it("libere se sbloccate per tutti, dopo 24 ore o se la partita non è finita", () => {
    expect(lockedUntil(end, "2026-12-11T21:10:00Z", t("2026-12-11T21:20:00Z"))).toBeNull();
    expect(lockedUntil(end, null, t("2026-12-12T20:53:00Z"))).toBeNull();
    expect(lockedUntil(null)).toBeNull();
    expect(lockedUntil(undefined)).toBeNull();
  });
});
