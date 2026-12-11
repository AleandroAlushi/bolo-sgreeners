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
  const { data, error } = await createPublicClient().rpc("check_stats_password", { pw });
  if (error) return { ok: false, message: "Non riesco a controllare la password adesso: riprova tra poco." };
  if (data !== true) return { ok: false, message: "Password sbagliata." };
  const jar = await cookies();
  const opts = { maxAge: 3 * 60 * 60, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
  jar.set(UNLOCK_COOKIE, pw, { ...opts, httpOnly: true });
  jar.set(UNLOCK_HINT_COOKIE, "1", opts);
  return { ok: true, message: "Sbloccate!" };
}

/** Chi ha la password (o admin e Statistiche) sblocca le statistiche per tutti. */
export async function releaseStatsForAll(): Promise<UnlockState> {
  const pw = (await cookies()).get(UNLOCK_COOKIE)?.value;
  let error: { message: string } | null = null;
  if (pw) ({ error } = await createPublicClient().rpc("release_stats", { pw }));
  else {
    const staff = await getStaff();
    if (!staff) return { ok: false, message: "Prima sblocca con la password." };
    ({ error } = await staff.supabase.rpc("release_stats", { pw: "" }));
  }
  return error ? { ok: false, message: "Non ci sono riuscito: riprova tra poco." } : { ok: true, message: "Statistiche visibili a tutti." };
}
