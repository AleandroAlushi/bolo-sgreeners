import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/account/session";
import { createSessionClient } from "@/lib/supabase/server";

/** Ritorno dall'accesso con Google: scambia il codice con la sessione e va avanti. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  if (code) {
    const supabase = await createSessionClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.redirect(new URL("/accedi?errore=google", url.origin));
}
