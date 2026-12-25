"use server";

/**
 * Registrazione e accesso dei tifosi: Google oppure email e password (con email di conferma).
 * Le email (conferma, password dimenticata) le manda Supabase tramite il server di posta di Gmail (SMTP): modelli e impostazioni
 * nella dashboard di Supabase, vedi docs/note/account-e-privacy.md.
 */
import { redirect } from "next/navigation";
import { z } from "zod";
import { fail, ok, type ActionState } from "@/lib/admin/forms";
import { isSupabaseConfigured } from "@/lib/env";
import { createSessionClient } from "@/lib/supabase/server";
import { NICKNAME_RE, likeExact } from "./rules";
import { getAccount, safeNext, siteOrigin } from "./session";

const email = z.string().trim().toLowerCase().email("Scrivi un'email valida.").max(200);
const password = z.string().min(8, "La password deve avere almeno 8 caratteri.").max(72, "La password è troppo lunga.");
const nickname = z
  .string()
  .trim()
  .transform((v) => v.replace(/\s+/g, " "))
  .refine((v) => NICKNAME_RE.test(v), "Il soprannome va da 3 a 20 caratteri: lettere, numeri, spazi, punto, trattino.");
const agree = (msg: string) => z.literal("on", { message: msg });

const firstError = (e: z.ZodError) => e.issues[0]?.message ?? "Controlla i campi.";
const notReady = () => fail("Il sito non è collegato al database: riprova più tardi.");

/** Messaggi di Supabase Auth in italiano (quelli che può vedere chi si registra). */
function authMessage(message: string) {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "Email o password sbagliate.";
  if (m.includes("email not confirmed")) return "Prima conferma l'email: apri il link che ti abbiamo mandato.";
  if (m.includes("rate limit") || m.includes("too many")) return "Troppi tentativi: riprova tra qualche minuto.";
  if (m.includes("password") && m.includes("weak")) return "Password troppo debole o già finita in fughe di dati: scegline un'altra.";
  if (m.includes("same password") || m.includes("different from the old")) return "La nuova password deve essere diversa da quella vecchia.";
  if (m.includes("signups not allowed") || m.includes("signup is disabled")) return "Le registrazioni non sono ancora aperte.";
  return "Qualcosa non ha funzionato: riprova tra poco.";
}

export async function signUpWithEmail(_: ActionState | null, fd: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured()) return notReady();
  const p = z
    .object({
      email,
      password,
      nickname,
      age: agree("Per registrarti devi avere almeno 14 anni."),
      privacy: agree("Per registrarti devi accettare l'informativa privacy."),
      website: z.string().max(0).optional(),
    })
    .safeParse(Object.fromEntries(fd));
  if (!p.success) return fail(firstError(p.error));
  const supabase = await createSessionClient();
  const { data: taken } = await supabase.from("profiles").select("id").ilike("nickname", likeExact(p.data.nickname)).maybeSingle();
  if (taken) return fail("Questo soprannome è già preso: scegline un altro.");
  const origin = await siteOrigin();
  const { error } = await supabase.auth.signUp({
    email: p.data.email,
    password: p.data.password,
    options: {
      emailRedirectTo: `${origin}/auth/conferma?next=/account`,
      // il profilo si crea dopo la conferma, con questi dati già compilati
      data: { nickname: p.data.nickname, age_ok: true, privacy_ok: true },
    },
  });
  if (error) return fail(authMessage(error.message));
  // Supabase risponde allo stesso modo anche se l'email è già registrata: così nessuno scopre chi è iscritto
  return ok(`Fatto! Ti abbiamo mandato un'email a ${p.data.email}: apri il link per confermare l'account. Se non la vedi, guarda nello spam.`);
}

export async function signInWithEmail(_: ActionState | null, fd: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured()) return notReady();
  const p = z.object({ email, password: z.string().min(1, "Scrivi la password."), next: z.string().optional() }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail(firstError(p.error));
  const supabase = await createSessionClient();
  const { error } = await supabase.auth.signInWithPassword({ email: p.data.email, password: p.data.password });
  if (error) return fail(authMessage(error.message));
  return { ok: true, message: "Sei dentro!", reloadTo: safeNext(p.data.next) };
}

export async function signInWithGoogle(fd: FormData): Promise<void> {
  if (!isSupabaseConfigured()) redirect("/accedi?errore=configurazione");
  const next = safeNext(String(fd.get("next") ?? ""));
  const supabase = await createSessionClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect("/accedi?errore=google");
  redirect(data.url);
}

export async function requestPasswordReset(_: ActionState | null, fd: FormData): Promise<ActionState> {
  if (!isSupabaseConfigured()) return notReady();
  const p = z.object({ email }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail(firstError(p.error));
  const supabase = await createSessionClient();
  const { error } = await supabase.auth.resetPasswordForEmail(p.data.email, {
    redirectTo: `${await siteOrigin()}/auth/conferma?next=/account/nuova-password`,
  });
  if (error && /rate limit|too many/i.test(error.message)) return fail(authMessage(error.message));
  // stessa risposta che l'email esista o no
  return ok("Se l'email è registrata, ti arriva un link per scegliere una nuova password.");
}

export async function updatePassword(_: ActionState | null, fd: FormData): Promise<ActionState> {
  const account = await getAccount();
  if (!account) return fail("Il link è scaduto: chiedine uno nuovo da \"Password dimenticata\".");
  const p = z
    .object({ password, confirm: z.string() })
    .refine((v) => v.password === v.confirm, "Le due password non coincidono.")
    .safeParse(Object.fromEntries(fd));
  if (!p.success) return fail(firstError(p.error));
  const { error } = await account.supabase.auth.updateUser({ password: p.data.password });
  if (error) return fail(authMessage(error.message));
  return { ok: true, message: "Password cambiata.", reloadTo: "/account" };
}

/** Crea o aggiorna il profilo (soprannome). Alla creazione servono anche le due conferme. */
export async function saveProfile(_: ActionState | null, fd: FormData): Promise<ActionState> {
  const account = await getAccount();
  if (!account) return fail("Devi prima entrare.");
  const raw = Object.fromEntries(fd);
  const isNew = !account.profile;
  const schema = isNew
    ? z.object({ nickname, age: agree("Devi avere almeno 14 anni."), privacy: agree("Devi accettare l'informativa privacy.") })
    : z.object({ nickname });
  const p = schema.safeParse(raw);
  if (!p.success) return fail(firstError(p.error));
  const { supabase, user } = account;
  const { error } = isNew
    ? await supabase.from("profiles").insert({ id: user.id, nickname: p.data.nickname })
    : await supabase.from("profiles").update({ nickname: p.data.nickname }).eq("id", user.id);
  if (error) {
    if (error.code === "23505") return fail("Questo soprannome è già preso: scegline un altro.");
    if (error.code === "42501") return fail("Questo soprannome non va bene: scegline un altro.");
    return fail("Salvataggio non riuscito, riprova tra poco.");
  }
  return { ok: true, message: isNew ? "Profilo creato!" : "Soprannome aggiornato.", reloadTo: "/account" };
}

export async function signOutAccount(): Promise<void> {
  const supabase = await createSessionClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function deleteAccount(_: ActionState | null, fd: FormData): Promise<ActionState> {
  const account = await getAccount();
  if (!account) return fail("Devi prima entrare.");
  if (account.hasRole) return fail("Questo account ha un ruolo nella squadra: si gestisce dall'admin.");
  if (String(fd.get("conferma") ?? "").trim().toUpperCase() !== "ELIMINA") return fail("Scrivi ELIMINA per confermare.");
  const { error } = await account.supabase.rpc("delete_my_account");
  if (error) return fail("Non ci sono riuscito: riprova tra poco o scrivici.");
  await account.supabase.auth.signOut();
  return { ok: true, message: "Account eliminato.", reloadTo: "/?account=eliminato" };
}
