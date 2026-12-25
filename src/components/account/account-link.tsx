"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { IconLock, IconUser } from "@/components/icons";
import { cx } from "@/components/ui";
import { isSupabaseConfigured } from "@/lib/env";
import { browserClient } from "@/lib/supabase/browser";

/**
 * Icone dell'intestazione (profilo e area squadra), con la stessa regola del feedback:
 * si colorano solo quando sei nella loro sezione. Essere entrati si vede dal pallino verde sull'omino.
 * La sessione si legge nel browser, così le pagine pubbliche restano in cache uguali per tutti.
 */
const iconLink = (active: boolean) =>
  cx(
    "relative inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-sm font-semibold transition-colors hover:bg-surface-2 hover:text-text sm:px-3",
    active ? "text-primary" : "text-muted",
  );

/** true se in questo browser c'è una sessione aperta. */
export function useSignedIn() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const sb = browserClient();
    sb.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = sb.auth.onAuthStateChange((_e, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);
  return signedIn;
}

export function AccountLinkView({ pathname }: { pathname: string }) {
  const signedIn = useSignedIn();
  const label = signedIn ? "Il tuo profilo" : "Accedi";
  const active = pathname === "/accedi" || pathname.startsWith("/account");
  return (
    <Link href={signedIn ? "/account" : "/accedi"} title={label} aria-label={label} aria-current={active ? "page" : undefined} className={iconLink(active)}>
      <span className="relative">
        <IconUser size={20} />
        {signedIn && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-primary ring-2 ring-bg" />}
      </span>
      <span className="hidden xl:inline">{label}</span>
    </Link>
  );
}

export function AccountLink() {
  return <AccountLinkView pathname={usePathname()} />;
}

export function TeamAreaLinkView({ pathname }: { pathname: string }) {
  const active = pathname.startsWith("/area-squadra");
  return (
    <Link href="/area-squadra" title="Area squadra (riservata)" aria-label="Area squadra (riservata)" aria-current={active ? "page" : undefined} className={iconLink(active)}>
      <IconLock size={16} />
      <span className="hidden xl:inline">Area squadra</span>
    </Link>
  );
}

export function TeamAreaLink() {
  return <TeamAreaLinkView pathname={usePathname()} />;
}
