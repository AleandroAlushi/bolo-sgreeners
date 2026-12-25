import { notFound } from "next/navigation";
import { AdminSection, Checkbox, Field, Grid, Input, Select } from "@/components/admin/fields";
import { ActionForm, ConfirmButton } from "@/components/admin/form";
import { PhotoInput } from "@/components/admin/photo-input";
import { PlayerForm } from "@/components/admin/player-form";
import { PrivateProfileFields } from "@/components/admin/private-profile-fields";
import { removeRosterEntry, savePrivateProfile, saveRosterEntry } from "@/lib/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";
import { formOptions } from "@/lib/admin/queries";
import { publicMediaUrl } from "@/lib/media";
import { PageHeader } from "@/components/ui";
import type { Tables } from "@/lib/supabase/database.types";

function RosterFields({ entry }: { entry?: Tables<"season_rosters"> }) {
  return (
    <>
      <Grid cols={3}>
        <Field label="Numero">
          <Input name="jersey_number" defaultValue={entry?.jersey_number ?? ""} inputMode="numeric" />
        </Field>
        <Field label="Ruolo">
          <Input name="role" defaultValue={entry?.role ?? ""} placeholder="es. Playmaker" list="ruoli" />
          <datalist id="ruoli">
            {["Playmaker", "Guardia", "Ala piccola", "Ala grande", "Centro"].map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </Field>
        <Field label="Soprannome di stagione">
          <Input name="nickname" defaultValue={entry?.nickname ?? ""} />
        </Field>
      </Grid>
      <div className="flex gap-4">
        <Checkbox name="is_active" label="Attivo (se no: niente figurina nella pagina Squadra e non spuntato tra i convocati della diretta)" defaultChecked={entry?.is_active ?? true} />
        <Checkbox name="is_captain" label="Capitano" defaultChecked={entry?.is_captain ?? false} />
        <Checkbox name="is_vice_captain" label="Vice capitano" defaultChecked={entry?.is_vice_captain ?? false} />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {entry?.photo_path && (
          // eslint-disable-next-line @next/next/no-img-element -- anteprima della foto caricata
          <img src={publicMediaUrl(entry.photo_path)!} alt="" className="h-20 w-16 rounded-lg object-cover object-top" />
        )}
        <Field label="Foto della stagione" hint="Figurina della pagina Squadra di questa stagione. JPG/PNG: le foto grandi vengono ridotte in automatico." className="min-w-56 flex-1">
          <PhotoInput name="photo" />
        </Field>
        {entry?.photo_path && <Checkbox name="remove_photo" label="Togli la foto" />}
      </div>
    </>
  );
}

export default async function AdminPlayerPage({ params }: PageProps<"/admin/giocatori/[id]">) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const { data: player } = await supabase.from("players").select("*").eq("id", id).maybeSingle();
  if (!player) notFound();
  const [opts, rosters, privateProfile] = await Promise.all([
    formOptions(supabase),
    supabase.from("season_rosters").select("*").eq("player_id", id),
    supabase.from("private_profiles").select("*").eq("player_id", id).maybeSingle(),
  ]);
  const seasonSlug = (sid: string | null) => opts.seasons.find((s) => s.id === sid)?.slug ?? "tutte";
  const free = opts.seasons.filter((s) => !(rosters.data ?? []).some((r) => r.season_id === s.id));
  return (
    <>
      <PageHeader title={player.nickname || player.first_name}>
        {player.first_name} {player.last_name}
      </PageHeader>
      <AdminSection title="Anagrafica">
        <PlayerForm player={player} />
      </AdminSection>
      <AdminSection title="Dati riservati" description="Visibili solo all'admin e agli account della squadra, mai ai visitatori.">
        <ActionForm action={savePrivateProfile}>
          <input type="hidden" name="player_id" value={id} />
          <PrivateProfileFields profile={privateProfile.data} season={opts.seasons.find((s) => s.is_current)?.slug ?? null} />
        </ActionForm>
      </AdminSection>
      <AdminSection title="Roster per stagione">
        {(rosters.data ?? [])
          .sort((a, b) => seasonSlug(a.season_id).localeCompare(seasonSlug(b.season_id)))
          .map((r) => (
            <div key={r.season_id} className="voce">
              <div className="mb-2 flex items-center justify-between">
                <p className="display text-lg">{seasonSlug(r.season_id)}</p>
                <form action={removeRosterEntry.bind(null, r.season_id, id)}>
                  <ConfirmButton message="Rimuovere il giocatore dal roster di questa stagione?">Rimuovi</ConfirmButton>
                </form>
              </div>
              <ActionForm action={saveRosterEntry} encType="multipart/form-data">
                <input type="hidden" name="season_id" value={r.season_id} />
                <input type="hidden" name="player_id" value={id} />
                <RosterFields entry={r} />
              </ActionForm>
            </div>
          ))}
        {free.length > 0 && (
          <div className="voce">
            <p className="mb-2 text-sm font-semibold">Aggiungi a un roster</p>
            <ActionForm action={saveRosterEntry} submitLabel="Aggiungi" encType="multipart/form-data">
              <input type="hidden" name="player_id" value={id} />
              <Field label="Stagione">
                <Select name="season_id" required>
                  {free.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.slug}
                    </option>
                  ))}
                </Select>
              </Field>
              <RosterFields />
            </ActionForm>
          </div>
        )}
      </AdminSection>
    </>
  );
}
