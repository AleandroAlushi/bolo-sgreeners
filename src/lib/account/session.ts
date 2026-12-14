import "server-only";
import { headers } from "next/headers";
import { connection } from "next/server";
import { env, isSupabaseConfigured } from "@/lib/env";
import { createSessionClient } from "@/lib/supabase/server";

/**
 * Account dei tifosi (pronostici): utente Supabase Auth + profilo con il soprannome.
 * Admin, Statistiche e squadra usano lo stesso login ma i loro permessi stanno in user_roles.
 */
export async function getAccount() {
  await connection();
  if (!isSupabaseConfigured()) return null;
  const supabase = await createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("nickname, created_at").eq("id", user.id).maybeSingle();
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
  const provider = (user.app_metadata?.provider as string | undefined) ?? "email";
  return { user, supabase, profile, provider, hasRole: !!role?.role };
}

/** Indirizzo del sito da cui arriva la richiesta (vale anche per le anteprime di Vercel e il sito in locale). */
export async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return env.siteUrl;
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || /^\d/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

/** Solo percorsi interni ("/account"), mai indirizzi esterni: evita i redirect verso siti altrui. */
export function safeNext(next: string | null | undefined, fallback = "/account") {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
