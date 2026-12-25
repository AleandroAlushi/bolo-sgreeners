import { AdminSection } from "@/components/admin/fields";
import { MatchForm } from "@/components/admin/match-form";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/admin/auth";
import { formOptions } from "@/lib/admin/queries";

export default async function NewMatchPage() {
  const { supabase } = await requireAdmin();
  const opts = await formOptions(supabase);
  return (
    <>
      <PageHeader title="Nuova partita" />
      <AdminSection title="Dati partita" description="Inserisci anche le partite tra altre squadre: servono per calcolare la classifica.">
      <MatchForm competitions={opts.competitions} teams={opts.teams} venues={opts.venues} />
    </AdminSection>
    </>
  );
}
