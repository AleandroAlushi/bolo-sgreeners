"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { OPEN_CONSENT_EVENT, isPrivatePath, readConsent, saveConsent } from "@/lib/consent";

type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[][] };
declare global {
  interface Window {
    clarity?: ClarityFn;
  }
}

const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID ?? "";

/** carica Microsoft Clarity: solo dopo il sì e mai nelle pagine riservate */
function loadClarity() {
  if (!CLARITY_ID || window.clarity) return;
  const c: ClarityFn = (...args: unknown[]) => {
    (c.q = c.q || []).push(args);
  };
  window.clarity = c;
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.clarity.ms/tag/${encodeURIComponent(CLARITY_ID)}`;
  document.head.appendChild(s);
  c("consentv2", { ad_Storage: "denied", analytics_Storage: "granted" });
}

/**
 * Banner dei cookie e caricamento di Clarity. Senza NEXT_PUBLIC_CLARITY_ID non compare niente:
 * il sito usa solo cookie tecnici e Vercel Web Analytics, che non chiedono il consenso.
 */
export function CookieConsent() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [granted, setGranted] = useState(false);

  useEffect(() => {
    if (!CLARITY_ID) return;
    // letto dopo il primo disegno: la scelta sta nella memoria del telefono, non sul server
    const t = setTimeout(() => {
      const c = readConsent();
      if (c) setGranted(c.analytics);
      else setOpen(true);
    }, 400);
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    return () => {
      clearTimeout(t);
      window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
    };
  }, []);

  // Clarity: parte dopo il sì, si ferma nelle pagine riservate e se si ritira il consenso
  useEffect(() => {
    if (!CLARITY_ID) return;
    const priv = isPrivatePath(pathname);
    if (granted && !priv) {
      if (!window.clarity) loadClarity();
      else window.clarity("start");
    } else if (window.clarity) {
      window.clarity("stop");
    }
  }, [granted, pathname]);

  const choose = (yes: boolean) => {
    saveConsent(yes);
    setGranted(yes);
    setOpen(false);
    if (!yes && window.clarity) {
      window.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "denied" });
      window.clarity("stop");
    }
  };

  // Esc chiude il banner come la X, cioè senza consenso
  const visible = open && !!CLARITY_ID && !isPrivatePath(pathname);
  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") choose(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible]);

  if (!visible) return null;
  return (
    <div
      role="dialog"
      aria-labelledby="cookie-titolo"
      aria-describedby="cookie-testo"
      className="fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-[250] mx-auto max-w-lg md:bottom-4"
    >
      <div className="foglio sospeso relative p-4 pr-12 shadow-2xl shadow-black/50">
        <button
          type="button"
          onClick={() => choose(false)}
          aria-label="Chiudi e rifiuta"
          className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center rounded-full text-lg text-muted hover:bg-surface-2 hover:text-text"
        >
          ×
        </button>
        <p id="cookie-titolo" className="font-semibold">
          Ci aiuti a migliorare il sito?
        </p>
        <p id="cookie-testo" className="mt-1 text-sm text-muted">
          Con il tuo ok usiamo Microsoft Clarity per vedere, in forma anonima, dove si tocca e cosa non funziona. Senza ok il sito
          funziona lo stesso. Puoi cambiare idea quando vuoi da &quot;Preferenze cookie&quot; in fondo alla pagina.{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-text">
            Privacy e cookie
          </Link>
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => choose(false)}
            className="press rounded-full border border-border min-h-11 text-sm font-semibold hover:bg-surface-2"
          >
            Rifiuta
          </button>
          <button
            type="button"
            onClick={() => choose(true)}
            className="press rounded-full border border-border min-h-11 text-sm font-semibold hover:bg-surface-2"
          >
            Accetta
          </button>
        </div>
      </div>
    </div>
  );
}

/** link "Preferenze cookie" del footer: riapre il banner */
export function CookiePreferencesLink({ className }: { className?: string }) {
  if (!CLARITY_ID) return null;
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}>
      Preferenze cookie
    </button>
  );
}
