import { ActionForm } from "@/components/admin/form";
import { Field, Input } from "@/components/admin/fields";
import { AdminShell } from "@/components/admin/admin-shell";
import { PageHeader } from "@/components/ui";
import { signIn } from "@/lib/admin/actions";

export default function LoginPage() {
  return (
    <AdminShell>
    <div className="mx-auto max-w-sm">
      <PageHeader title="Admin" icon="lucchetto">
        Solo per chi gestisce il sito
      </PageHeader>
      <div className="pannello">
        <ActionForm action={signIn} submitLabel="Entra">
          <Field label="Email">
            <Input name="email" type="email" autoComplete="email" required />
          </Field>
          <Field label="Password">
            <Input name="password" type="password" autoComplete="current-password" required />
          </Field>
        </ActionForm>
      </div>
    </div>
    </AdminShell>
  );
}
