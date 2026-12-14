import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Field, Input } from "@/components/admin/fields";
import { ActionForm } from "@/components/admin/form";
import { LoadingBlock } from "@/components/loading";
import { deleteAccount, saveProfile, signOutAccount } from "@/lib/account/actions";
import { NICKNAME_HINT } from "@/lib/account/rules";
import { getAccount } from "@/lib/account/session";

export const metadata: Metadata = { title: "Il tuo profilo", robots: { index: false } };

function Check({ name, children }: { name: string; children: ReactNode }) {
  return (
    <label className="flex items-start gap-2.5 text-sm text-muted">
      <input type="checkbox" name={name} required className="mt-0.5 h-4 w-4 shrink-0 accent-primary" />
      <span>{children}</span>
    </label>
  );
}

async function Account() {
  const account = await getAccount();
  if (!account) redirect("/accedi");
  const { user, profile, provider, hasRole } = account;
  const suggested = typeof user.user_metadata?.nickname === "string" ? user.user_metadata.nickname : "";

  if (!profile) {
    return (
      <>
        <h1 className="display mt-1 text-5xl leading-none">Ultimo passo</h1>
        <p className="mb-6 mt-3 text-muted">Scegli il soprannome con cui comparirai nei pronostici.</p>
        <div className="card p-5">
          <ActionForm action={saveProfile} submitLabel="Crea il profilo">
            <Field label="Soprannome" hint={NICKNAME_HINT}>
              <Input name="nickname" defaultValue={suggested} autoComplete="nickname" minLength={3} maxLength={20} required />
            </Field>
            <Check name="age">Ho almeno 14 anni.</Check>
            <Check name="privacy">
              Ho letto l&apos;
              <Link href="/privacy" target="_blank" className="text-text underline underline-offset-2">
                informativa privacy
              </Link>
              .
            </Check>
          </ActionForm>
        </div>
        <form action={signOutAccount} className="mt-4">
          <button className="text-sm text-muted underline underline-offset-2 hover:text-text">Esci</button>
        </form>
      </>
    );
  }

  return (
    <>
      <h1 className="display mt-1 text-5xl leading-none">Ciao {profile.nickname}!</h1>
      <p className="mt-3 text-muted">
        Entrato come <span className="text-text">{user.email}</span>
        {provider === "google" ? " con Google" : ""}.
      </p>

      <section className="card mt-6 p-5">
        <h2 className="display mb-3 text-2xl leading-none">Soprannome</h2>
        <ActionForm action={saveProfile} submitLabel="Salva">
          <Field label="Soprannome" hint={NICKNAME_HINT}>
            <Input name="nickname" defaultValue={profile.nickname} minLength={3} maxLength={20} required />
          </Field>
        </ActionForm>
      </section>

      {provider === "email" && (
        <section className="card mt-4 p-5">
          <h2 className="display text-2xl leading-none">Password</h2>
          <p className="mt-2 text-sm text-muted">
            <Link href="/account/nuova-password" className="text-text underline underline-offset-2">
              Cambia la password
            </Link>
          </p>
        </section>
      )}

      <form action={signOutAccount} className="mt-6">
        <button className="press rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-surface-2">Esci</button>
      </form>

      {!hasRole && (
        <details className="mt-10 rounded-xl border border-loss/30 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-loss">Elimina l&apos;account</summary>
          <p className="mt-2 text-sm text-muted">
            Cancelliamo subito account, soprannome e tutto quello che hai fatto sul sito con questo profilo. Non si può annullare.
          </p>
          <div className="mt-3">
            <ActionForm action={deleteAccount} submitLabel="Elimina per sempre">
              <Field label="Scrivi ELIMINA per confermare">
                <Input name="conferma" autoComplete="off" required />
              </Field>
            </ActionForm>
          </div>
        </details>
      )}
    </>
  );
}

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-md py-6">
      <p className="eyebrow text-secondary">Il tuo profilo Sgreeners</p>
      <Suspense fallback={<LoadingBlock rows={4} />}>
        <Account />
      </Suspense>
    </div>
  );
}
