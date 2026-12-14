import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createProfileFromSignup } from "@/lib/account/finish";
import { safeNext } from "@/lib/account/session";
import { createSessionClient } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["signup", "email", "recovery", "email_change", "invite", "magiclink"];

/**
 * Link delle email (conferma della registrazione, password dimenticata, cambio email).
 * I modelli delle email puntano qui con token_hash: funziona anche aprendo l'email su un altro telefono.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(url.searchParams.get("next"));
  if (tokenHash && type && TYPES.includes(type)) {
    const supabase = await createSessionClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      if (type === "signup" || type === "email") await createProfileFromSignup(supabase);
      return NextResponse.redirect(new URL(type === "recovery" ? "/account/nuova-password" : next, url.origin));
    }
  }
  return NextResponse.redirect(new URL("/accedi?errore=link", url.origin));
}
