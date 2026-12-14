"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IconUser } from "@/components/icons";
import { cx } from "@/components/ui";
import { browserClient } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/env";

/**
 * Icona del profilo nell'intestazione: "Accedi" o "Il tuo profilo". La sessione si legge nel browser,
 * così le pagine pubbliche restano in cache uguali per tutti.
 */
export function AccountLink() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const sb = browserClient();
    sb.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = sb.auth.onAuthStateChange((_e, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);
  const label = signedIn ? "Il tuo profilo" : "Accedi";
  return (
    <Link
      href={signedIn ? "/account" : "/accedi"}
      title={label}
      aria-label={label}
      className={cx(
        "relative inline-flex items-center gap-1 rounded-full px-2 py-1.5 sm:px-3 text-sm font-semibold transition-colors hover:bg-surface-2 hover:text-text",
        signedIn ? "text-primary" : "text-muted",
      )}
    >
      <IconUser size={18} />
      <span className="hidden lg:inline">{label}</span>
    </Link>
  );
}
