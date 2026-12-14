import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Field, Input } from "@/components/admin/fields";
import { ActionForm } from "@/components/admin/form";
import { LoadingBlock } from "@/components/loading";
import { updatePassword } from "@/lib/account/actions";
import { getAccount } from "@/lib/account/session";

export const metadata: Metadata = { title: "Nuova password", robots: { index: false } };

async function Form() {
  if (!(await getAccount())) redirect("/accedi?errore=link");
  return (
    <div className="card p-5">
      <ActionForm action={updatePassword} submitLabel="Salva la password">
        <Field label="Nuova password" hint="Almeno 8 caratteri.">
          <Input name="password" type="password" autoComplete="new-password" minLength={8} required />
        </Field>
        <Field label="Ripeti la password">
          <Input name="confirm" type="password" autoComplete="new-password" minLength={8} required />
        </Field>
      </ActionForm>
    </div>
  );
}

export default function NewPasswordPage() {
  return (
    <div className="mx-auto max-w-sm py-6">
      <h1 className="display mb-6 text-5xl leading-none">Nuova password</h1>
      <Suspense fallback={<LoadingBlock rows={3} />}>
        <Form />
      </Suspense>
    </div>
  );
}
