import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getStaff } from "@/lib/admin/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { STATS_LOCK_MAX_HOURS, UNLOCK_COOKIE } from "./stats-lock-shared";

/**
 * Statistiche bloccate dopo la partita (dall'11/12/2026): da "Termina partita" nella diretta, le
 * statistiche dei giocatori sul sito restano nascoste. Dopo la partita la squadra si ritrova, il
 * coach legge i numeri e gli altri indovinano. Chi ha la password (Admin → Area squadra; la
 * conoscono l'admin e il coach) le vede sul suo telefono e con un pulsante le sblocca per tutti.
 * Se nessuno lo fa, il blocco finisce comunque dopo 24 ore.
 */
export interface StatsLock {
  matchId: string;
}

/** Partita finita e non ancora sbloccata per tutti, se c'è. Letto a ogni richiesta, mai dalla cache. */
export async function getStatsLock(): Promise<StatsLock | null> {
  await connection();
  if (!isSupabaseConfigured()) return null;
  const since = new Date(Date.now() - STATS_LOCK_MAX_HOURS * 3_600_000).toISOString();
  const { data } = await createPublicClient()
    .from("live_games")
    .select("match_id")
    .neq("status", "live")
    .is("stats_released_at", null)
    .gt("finished_at", since)
    .order("finished_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? { matchId: data.match_id } : null;
}

/**
 * Sbloccate su questo telefono (nel cookie c'è il gettone dato dalla password giusta, non la password)
 * o chi prende le statistiche (admin e Statistiche).
 */
export async function isStatsUnlocked(): Promise<boolean> {
  const token = (await cookies()).get(UNLOCK_COOKIE)?.value;
  if (token) {
    const { data } = await createPublicClient().rpc("check_stats_token", { token });
    if (data === true) return true;
  }
  return (await getStaff()) !== null;
}
