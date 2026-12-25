import type { Metadata } from "next";
import { Field, Input } from "@/components/admin/fields";
import { ActionForm } from "@/components/admin/form";
import { PageHeader } from "@/components/ui";
import { signIn } from "@/lib/admin/actions";

export const metadata: Metadata = { title: "Area squadra", robots: { index: false } };

export default function TeamLoginPage() {
  return (
    <div className="mx-auto max-w-sm">
      <PageHeader title="Area squadra" icon="lucchetto">
        Per giocatori e staff
      </PageHeader>
      <div className="pannello">
        <p className="mb-4 text-muted">Compleanni, paste e allenamenti: le cose di squadra che non sono pubbliche.</p>
        <ActionForm action={signIn} submitLabel="Entra">
          <input type="hidden" name="next" value="/area-squadra" />
          <Field label="Email">
            <Input name="email" type="email" autoComplete="email" required />
          </Field>
          <Field label="Password">
            <Input name="password" type="password" autoComplete="current-password" required />
          </Field>
        </ActionForm>
      </div>
      <p className="mt-4 text-muted">Le credenziali le dà l&apos;admin della squadra.</p>
    </div>
  );
}
