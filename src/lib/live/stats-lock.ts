import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getStaff } from "@/lib/admin/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { STATS_LOCK_MINUTES, UNLOCK_COOKIE } from "./stats-lock-shared";

/**
 * Statistiche bloccate dopo la partita (dall'11/12/2026): per un'ora da "Termina partita" nella
 * diretta, le statistiche dei giocatori sul sito restano nascoste. Dopo la partita la squadra si
 * ritrova, il coach legge i numeri e gli altri indovinano. Si sbloccano con la password che
 * l'admin imposta in Admin → Area squadra (la conoscono l'admin e il coach).
 */
export interface StatsLock {
  matchId: string;
  /** fine del blocco (ms) */
  until: number;
}

/** Partita finita da meno di un'ora, se c'è. Letto a ogni richiesta, mai dalla cache. */
export async function getStatsLock(): Promise<StatsLock | null> {
  await connection();
  if (!isSupabaseConfigured()) return null;
  const since = new Date(Date.now() - STATS_LOCK_MINUTES * 60_000).toISOString();
  const { data } = await createPublicClient()
    .from("live_games")
    .select("match_id, finished_at")
    .neq("status", "live")
    .gt("finished_at", since)
    .order("finished_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data?.finished_at) return null;
  const until = new Date(data.finished_at).getTime() + STATS_LOCK_MINUTES * 60_000;
  return until > Date.now() ? { matchId: data.match_id, until } : null;
}

/** Sbloccate su questo telefono (password giusta nel cookie) o chi prende le statistiche (admin e Statistiche). */
export async function isStatsUnlocked(): Promise<boolean> {
  const pw = (await cookies()).get(UNLOCK_COOKIE)?.value;
  if (pw) {
    const { data } = await createPublicClient().rpc("check_stats_password", { pw });
    if (data === true) return true;
  }
  return (await getStaff()) !== null;
}
