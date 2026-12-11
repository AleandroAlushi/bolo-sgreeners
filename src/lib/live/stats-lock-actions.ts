"use server";

import { cookies } from "next/headers";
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
