"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Field, Input } from "@/components/admin/fields";
import { ActionForm } from "@/components/admin/form";
import { cx } from "@/components/ui";
import { GoogleSignIn } from "./google-sign-in";
import { requestPasswordReset, signInWithEmail, signInWithGoogle, signUpWithEmail } from "@/lib/account/actions";
import { NICKNAME_HINT } from "@/lib/account/rules";

type Tab = "entra" | "registrati" | "password";

function GoogleButton({ next }: { next: string }) {
  return (
    <form action={signInWithGoogle}>
      <input type="hidden" name="next" value={next} />
      <button
        type="submit"
        className="press flex w-full items-center justify-center gap-2.5 rounded-full border border-border bg-white py-2.5 text-sm font-semibold text-[#1f1f1f] hover:opacity-90"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        Continua con Google
      </button>
    </form>
  );
}

function Check({ name, children }: { name: string; children: ReactNode }) {
  return (
    <label className="flex items-start gap-2.5 text-sm text-muted">
      <input type="checkbox" name={name} required className="mt-0.5 h-4 w-4 shrink-0 accent-primary" />
      <span>{children}</span>
    </label>
  );
}

export function LoginPanel({ next, error }: { next: string; error?: string }) {
  const [tab, setTab] = useState<Tab>("entra");
  const tabs: { id: Tab; label: string }[] = [
    { id: "entra", label: "Entra" },
    { id: "registrati", label: "Registrati" },
  ];
  return (
    <div className="card p-5">
      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-loss/40 bg-loss/10 px-3 py-2 text-sm text-loss">
          {error}
        </p>
      )}
      <GoogleSignIn next={next} fallback={<GoogleButton next={next} />} />
      <div className="my-4 flex items-center gap-3 text-xs uppercase tracking-wide text-muted">
        <span className="h-px flex-1 bg-border" /> oppure con l&apos;email <span className="h-px flex-1 bg-border" />
      </div>
      {tab !== "password" && (
        <div role="group" aria-label="Entra o registrati" className="mb-4 grid grid-cols-2 gap-1 rounded-full bg-surface-2 p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cx("rounded-full py-1.5 text-sm font-semibold transition-colors", tab === t.id ? "bg-bg text-text shadow" : "text-muted hover:text-text")}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {tab === "entra" && (
        <>
          <ActionForm key="entra" action={signInWithEmail} submitLabel="Entra">
            <input type="hidden" name="next" value={next} />
            <Field label="Email">
              <Input name="email" type="email" autoComplete="email" required />
            </Field>
            <Field label="Password">
              <Input name="password" type="password" autoComplete="current-password" required />
            </Field>
          </ActionForm>
          <button type="button" onClick={() => setTab("password")} className="mt-3 text-sm text-muted underline underline-offset-2 hover:text-text">
            Password dimenticata?
          </button>
        </>
      )}

      {tab === "registrati" && (
        <ActionForm key="registrati" action={signUpWithEmail} submitLabel="Crea l'account">
          <Field label="Soprannome" hint={NICKNAME_HINT}>
            <Input name="nickname" autoComplete="nickname" minLength={3} maxLength={20} required />
          </Field>
          <Field label="Email">
            <Input name="email" type="email" autoComplete="email" required />
          </Field>
          <Field label="Password" hint="Almeno 8 caratteri.">
            <Input name="password" type="password" autoComplete="new-password" minLength={8} required />
          </Field>
          {/* trappola per i bot: nascosta alle persone */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          <Check name="age">Ho almeno 14 anni.</Check>
          <Check name="privacy">
            Ho letto l&apos;
            <Link href="/privacy" target="_blank" className="text-text underline underline-offset-2">
              informativa privacy
            </Link>
            .
          </Check>
        </ActionForm>
      )}

      {tab === "password" && (
        <>
          <p className="mb-3 text-sm text-muted">Scrivi l&apos;email con cui ti sei registrato: ti mandiamo un link per sceglierne una nuova.</p>
          <ActionForm key="password" action={requestPasswordReset} submitLabel="Mandami il link">
            <Field label="Email">
              <Input name="email" type="email" autoComplete="email" required />
            </Field>
          </ActionForm>
          <button type="button" onClick={() => setTab("entra")} className="mt-3 text-sm text-muted underline underline-offset-2 hover:text-text">
            ← Torna all&apos;accesso
          </button>
        </>
      )}
    </div>
  );
}
