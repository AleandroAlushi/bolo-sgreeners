import "server-only";
import type { createSessionClient } from "@/lib/supabase/server";
import { NICKNAME_RE } from "./rules";

type Supabase = Awaited<ReturnType<typeof createSessionClient>>;

/**
 * Dopo la conferma dell'email: se alla registrazione aveva scelto soprannome e spuntato le due
 * conferme, il profilo si crea da solo. Se qualcosa non va (es. soprannome preso nel frattempo)
 * lo completa a mano in /account.
 */
export async function createProfileFromSignup(supabase: Supabase) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const meta = user.user_metadata ?? {};
  const nickname = typeof meta.nickname === "string" ? meta.nickname.trim() : "";
  if (!NICKNAME_RE.test(nickname) || meta.age_ok !== true || meta.privacy_ok !== true) return;
  const { data: existing } = await supabase.from("profiles").select("id").eq("id", user.id).maybeSingle();
  if (existing) return;
  await supabase.from("profiles").insert({ id: user.id, nickname });
}
