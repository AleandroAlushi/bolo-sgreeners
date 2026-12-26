import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONFIG, DISTANCES } from "@/game/tiro/config";

/** Il database rifà i conti con gli stessi numeri: se si cambia game-config.json serve una migration nuova. */
describe("regole del gioco nel database", () => {
  const dir = new URL("../../supabase/migrations/", import.meta.url);
  const text = readdirSync(dir).sort().map((f) => readFileSync(new URL(f, dir), "utf8")).filter((t) => t.includes("function public.tiro_distanza")).at(-1)!;
  it("distanze, tempi, finestre e punti", () => {
    const rows = [...text.matchAll(/\((\d), (\d+), (\d+), (\d+), (\d+)\)/g)].map((m) => m.slice(1).map(Number));
    expect(rows).toEqual(DISTANCES.map((d, i) => [i, Math.round(d.tempo * 1000), Math.round(d.perfetto * 1000), Math.round(d.buono * 1000), d.valore]));
    // il posto del BOLO è distanza * 5 + angolo
    expect(DISTANCES.every((d) => d.angoli.length === 5)).toBe(true);
  });
  it("parole del BOLO e numero di tiri", () => {
    expect(text).toContain(`p_parola not in (${CONFIG.bolo.parole.map((p) => `'${p}'`).join(", ")})`);
    expect(CONFIG.sfida.tiri).toBe(10);
  });
});
