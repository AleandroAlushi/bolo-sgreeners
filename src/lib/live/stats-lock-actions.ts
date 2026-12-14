"use server";

import { cookies } from "next/headers";
import { getStaff } from "@/lib/admin/auth";
import { createPublicClient } from "@/lib/supabase/public";
import { UNLOCK_COOKIE, UNLOCK_HINT_COOKIE } from "./stats-lock-shared";

export interface UnlockState {
  ok: boolean;
  message: string;
}

/** Password giusta: le statistiche si sbloccano su questo telefono (per qualche ora). */
export async function unlockStats(_: UnlockState | null, fd: FormData): Promise<UnlockState> {
  const pw = String(fd.get("password") ?? "").trim();
  if (!pw) return { ok: false, message: "Scrivi la password." };
  // dopo 20 tentativi sbagliati in 10 minuti il database si ferma per qualche minuto (contro chi prova a indovinarla)
  const { data: token, error } = await createPublicClient().rpc("stats_unlock_token", { pw });
  if (error) {
    const busy = /troppi tentativi/i.test(error.message);
    return { ok: false, message: busy ? "Troppi tentativi sbagliati: riprova tra qualche minuto." : "Non riesco a controllare la password adesso: riprova tra poco." };
  }
  if (!token) return { ok: false, message: "Password sbagliata." };
  const jar = await cookies();
  const opts = { maxAge: 3 * 60 * 60, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
  jar.set(UNLOCK_COOKIE, token, { ...opts, httpOnly: true });
  jar.set(UNLOCK_HINT_COOKIE, "1", opts);
  return { ok: true, message: "Sbloccate!" };
}

/** Chi ha la password (o admin e Statistiche) sblocca le statistiche per tutti. */
export async function releaseStatsForAll(): Promise<UnlockState> {
  const token = (await cookies()).get(UNLOCK_COOKIE)?.value;
  let error: { message: string } | null = null;
  if (token) ({ error } = await createPublicClient().rpc("release_stats", { pw: token }));
  else {
    const staff = await getStaff();
    if (!staff) return { ok: false, message: "Prima sblocca con la password." };
    ({ error } = await staff.supabase.rpc("release_stats", { pw: "" }));
  }
  return error ? { ok: false, message: "Non ci sono riuscito: riprova tra poco." } : { ok: true, message: "Statistiche visibili a tutti." };
}
