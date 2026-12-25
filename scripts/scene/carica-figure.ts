/**
 * Carica su Supabase i mezzi busti scontornati per il campo (components/scene/court.tsx):
 * bucket "media", players/figure/<slug>.webp. Solo i giocatori in rosa nella stagione indicata.
 *
 *   npx tsx --env-file-if-exists=.env.local scripts/scene/carica-figure.ts <cartella> [stagione] [--sostituisci]
 *
 * I file si chiamano <slug>.webp, 460 pixel di larghezza, fondo trasparente. Senza --sostituisci
 * quelli già caricati restano com'erano. Serve SUPABASE_SERVICE_ROLE_KEY in .env.local.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const replace = process.argv.includes("--sostituisci");
const [dir, season = "2026-27"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));

(async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!dir) throw new Error("Uso: carica-figure.ts <cartella> [stagione] [--sostituisci]");
  if (!url || !key) throw new Error("Mancano NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY in .env.local");
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data: roster, error } = await db.from("v_season_roster").select("player_slug").eq("season_slug", season);
  if (error) throw error;
  for (const { player_slug: slug } of roster ?? []) {
    const file = join(dir, `${slug}.webp`);
    if (!existsSync(file)) {
      console.log(`${slug}: manca il file, sul campo si vedrà il tondo`);
      continue;
    }
    const up = await db.storage.from("media").upload(`players/figure/${slug}.webp`, readFileSync(file), { contentType: "image/webp", cacheControl: "604800", upsert: replace });
    console.log(`${slug}: ${up.error ? up.error.message : "caricato"}`);
  }
})().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
