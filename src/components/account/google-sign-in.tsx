"use client";

import { useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";

/**
 * Pulsante ufficiale "Accedi con Google" (Google Identity Services). La finestra di Google mostra
 * "per continuare su bolo-sgreeners.vercel.app" invece dell'indirizzo di Supabase: Google ci dà un
 * ID token, che passiamo a Supabase con signInWithIdToken (con un nonce contro il riuso del token).
 * Il dominio del sito deve stare tra le "Origini JavaScript autorizzate" del client su Google Cloud.
 * Senza NEXT_PUBLIC_GOOGLE_CLIENT_ID, o se lo script di Google non si carica, si usa il pulsante
 * di riserva (giro classico passando da Supabase).
 */
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const SCRIPT = "https://accounts.google.com/gsi/client";

interface GoogleId {
  initialize(o: { client_id: string; callback: (r: { credential: string }) => void; nonce: string; use_fedcm_for_prompt?: boolean; itp_support?: boolean; ux_mode?: "popup" }): void;
  renderButton(el: HTMLElement, o: Record<string, string | number>): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

function loadScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    const s = existing ?? document.createElement("script");
    s.addEventListener("load", () => resolve());
    s.addEventListener("error", () => reject(new Error("gsi")));
    if (!existing) {
      s.src = SCRIPT;
      s.async = true;
      document.head.appendChild(s);
    }
  });
}

async function makeNonce() {
  const raw = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
  return { raw, hashed };
}

export function GoogleSignIn({ next, fallback }: { next: string; fallback: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"loading" | "ready" | "fallback">(CLIENT_ID ? "loading" : "fallback");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!CLIENT_ID) return;
    let alive = true;
    (async () => {
      try {
        await loadScript();
        const { raw, hashed } = await makeNonce();
        if (!alive || !box.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          nonce: hashed,
          ux_mode: "popup",
          itp_support: true,
          callback: async ({ credential }) => {
            setError(null);
            const { error: e } = await browserClient().auth.signInWithIdToken({ provider: "google", token: credential, nonce: raw });
            if (e) {
              setError("L'accesso con Google non è andato a buon fine: riprova.");
              return;
            }
            window.location.assign(next);
          },
        });
        window.google.accounts.id.renderButton(box.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "pill",
          text: "continue_with",
          logo_alignment: "center",
          locale: "it",
          width: Math.min(400, box.current.clientWidth || 320),
        });
        setMode("ready");
      } catch {
        if (alive) setMode("fallback");
      }
    })();
    return () => {
      alive = false;
    };
  }, [next]);

  if (mode === "fallback") return <>{fallback}</>;
  return (
    <div>
      <div ref={box} className="flex min-h-11 w-full justify-center [color-scheme:light]" />
      {error && (
        <p role="alert" className="mt-2 text-center text-sm text-loss">
          {error}
        </p>
      )}
    </div>
  );
}
