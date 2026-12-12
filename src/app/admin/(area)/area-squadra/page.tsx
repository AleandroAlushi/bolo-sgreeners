import Link from "next/link";
import { AdminSection, Checkbox, Field, Grid, Input, Select } from "@/components/admin/fields";
import { ActionForm, ConfirmButton } from "@/components/admin/form";
import { Badge } from "@/components/ui";
import { addPasteExtra, addTrainingBreak, deletePasteExtra, deleteTrainingBreak, savePasteTurns, updatePasteExtra, saveTrainingSchedule, setAccessRole, setStatsPassword } from "@/lib/admin/actions";
import { requireAdmin } from "@/lib/admin/auth";
import { formatDate } from "@/lib/domain/format";
import { joinNames, planPaste } from "@/lib/domain/paste";
import { getTeamArea } from "@/lib/team/data";

const WEEKDAYS = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];

export default async function AdminTeamAreaPage() {
  const { supabase } = await requireAdmin();
  const [{ data: seasons }, access, { data: schedules }, { data: breaks }, { data: hasStatsPassword }, team] = await Promise.all([
    supabase.from("seasons").select("id, slug, is_current").order("slug", { ascending: false }),
    supabase.rpc("admin_list_access"),
    supabase.from("training_schedule").select("*"),
    supabase.from("training_breaks").select("*").order("start_date"),
    supabase.rpc("stats_password_is_set"),
    getTeamArea(supabase),
  ]);
  const season = (seasons ?? []).find((s) => s.is_current) ?? seasons?.[0];
  const schedule = (schedules ?? []).find((s) => s.season_id === season?.id);
  const year = Number(season?.slug.slice(0, 4));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="display text-3xl">Area squadra</h1>
        <Link href="/area-squadra" className="text-sm text-primary hover:underline">
          Apri l&apos;area squadra →
        </Link>
      </div>

      <AdminSection
        title="Accessi"
        description={
          <>
            Chi ha il ruolo <strong>squadra</strong> entra in /area-squadra e vede compleanni e paste, senza poter modificare nulla. Crea prima l&apos;account in
            Supabase (Authentication → Users → Add user, con email e password), poi attivalo qui. Può essere un account per persona o uno condiviso da tutta la
            squadra.
          </>
        }
      >
        {access.error ? (
          <p className="text-sm text-loss">{access.error.message}</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {(access.data ?? []).map((u) => (
              <li key={u.user_id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>
                  <strong>{u.email}</strong>{" "}
                  {u.last_sign_in_at && <span className="text-xs text-muted">· ultimo accesso {formatDate(u.last_sign_in_at.slice(0, 10))}</span>}
                </span>
                <Badge tone={u.role === "admin" ? "primary" : u.role === "stats" ? "loss" : u.role === "team" ? "secondary" : "neutral"}>
                  {u.role === "admin" ? "admin" : u.role === "stats" ? "statistiche" : u.role === "team" ? "squadra" : "nessun accesso"}
                </Badge>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={setAccessRole} submitLabel="Applica">
          <Grid cols={2}>
            <Field label="Email dell'account">
              <Input name="email" type="email" required />
            </Field>
            <Field label="Accesso">
              <Select name="role" defaultValue="team">
                <option value="team">Squadra (sola lettura, dati riservati)</option>
                <option value="stats">Statistiche (diretta, Oggi e grafiche; non modifica il resto)</option>
                <option value="admin">Admin (può modificare tutto)</option>
                <option value="">Nessuno (togli l&apos;accesso)</option>
              </Select>
            </Field>
          </Grid>
        </ActionForm>
      </AdminSection>

      <AdminSection
        title="Statistiche bloccate dopo la partita"
        description={
          <>
            Da &quot;Termina partita&quot; nella diretta, le statistiche dei giocatori sul sito sono nascoste a tutti (tranne admin e Statistiche, entrati
            con il loro account). Con questa password, da dare al coach, si vedono sul proprio telefono e con il pulsante &quot;Mostra le statistiche a
            tutti&quot; si sbloccano per tutti. Se nessuno lo fa, si sbloccano da sole dopo 24 ore. Maiuscole e spazi non contano.
          </>
        }
      >
        <p className="text-sm">
          {hasStatsPassword ? (
            <Badge tone="primary">Password impostata</Badge>
          ) : (
            <Badge tone="loss">Nessuna password: le sbloccano per tutti solo admin e Statistiche (o le 24 ore)</Badge>
          )}
        </p>
        <ActionForm action={setStatsPassword} submitLabel={hasStatsPassword ? "Cambia password" : "Imposta password"}>
          <Field label="Nuova password">
            <Input name="password" type="password" autoComplete="new-password" minLength={4} required />
          </Field>
        </ActionForm>
      </AdminSection>

      {team && <PasteTurns team={team} />}
      {team && <PasteExtras team={team} />}

      {season && (
        <AdminSection title={`Allenamenti ${season.slug}`} description="Servono per il calendario delle paste: giorni della settimana e periodo della stagione.">
          <ActionForm action={saveTrainingSchedule}>
            <input type="hidden" name="season_id" value={season.id} />
            <Grid cols={2}>
              <Field label="Primo allenamento (dal)">
                <Input type="date" name="start_date" defaultValue={schedule?.start_date ?? `${year}-09-01`} required />
              </Field>
              <Field label="Ultimo allenamento (al)">
                <Input type="date" name="end_date" defaultValue={schedule?.end_date ?? `${year + 1}-05-31`} required />
              </Field>
            </Grid>
            <div className="flex flex-wrap gap-4">
              {WEEKDAYS.map((d, i) => (
                <Checkbox key={d} name="weekdays" value={String(i + 1)} label={d} defaultChecked={(schedule?.weekdays ?? [1, 4]).includes(i + 1)} />
              ))}
            </div>
          </ActionForm>
        </AdminSection>
      )}

      {season && (
        <AdminSection title="Pause" description="Periodi senza allenamenti (vacanze di Natale, Pasqua…): le paste di quei giorni slittano al primo allenamento utile. Anche i giorni di partita sono esclusi da soli.">
          <ul className="space-y-1">
            {(breaks ?? [])
              .filter((b) => b.season_id === season.id)
              .map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2 text-sm">
                  <span>
                    <strong>{b.label}</strong>{" "}
                    <span className="text-muted">
                      · {formatDate(b.start_date)} – {formatDate(b.end_date)}
                    </span>
                  </span>
                  <form action={deleteTrainingBreak.bind(null, b.id)}>
                    <ConfirmButton message={`Eliminare la pausa "${b.label}"?`}>Elimina</ConfirmButton>
                  </form>
                </li>
              ))}
          </ul>
          <ActionForm action={addTrainingBreak} submitLabel="Aggiungi pausa">
            <input type="hidden" name="season_id" value={season.id} />
            <Grid cols={3}>
              <Field label="Nome">
                <Input name="label" placeholder="Vacanze di Natale" required />
              </Field>
              <Field label="Dal">
                <Input type="date" name="start_date" required />
              </Field>
              <Field label="Al (compreso)">
                <Input type="date" name="end_date" required />
              </Field>
            </Grid>
          </ActionForm>
        </AdminSection>
      )}
    </>
  );
}

/** "10-04" → "04/10" */
const toDayMonth = (md: string | null) => (md ? `${md.slice(3)}/${md.slice(0, 2)}` : "");

/** Tutti i turni delle paste della stagione, modificabili insieme. */
function PasteTurns({ team }: { team: NonNullable<Awaited<ReturnType<typeof getTeamArea>>> }) {
  const plan = planPaste(team.people, team.setup);
  const slotOf = new Map(plan.slots.map((s) => [s.personId, s]));
  const unplaced = new Set(plan.unplaced.map((p) => p.id));
  // in ordine di turno; poi chi non ha un giorno, poi gli esenti
  const rank = (id: string, exempt: boolean | undefined) => {
    const slot = slotOf.get(id);
    if (slot) return `0${slot.day}`;
    if (exempt) return "3";
    return unplaced.has(id) ? "1" : "2";
  };
  const people = [...team.people].sort((a, b) => rank(a.id, a.exempt).localeCompare(rank(b.id, b.exempt)) || a.name.localeCompare(b.name));
  const season = team.season.slug;
  return (
    <AdminSection
      title={`Turni delle paste ${season}`}
      description="Scrivi il giorno (gg/mm) e salva: se quel giorno non c'è allenamento o c'è una partita, il turno slitta da solo al primo allenamento libero."
    >
      <ActionForm action={savePasteTurns} submitLabel="Salva i turni">
        <input type="hidden" name="season" value={season} />
        <ul className="divide-y divide-border/60">
          {people.map((p) => {
            const slot = slotOf.get(p.id);
            const shifted = slot && slot.day !== slot.target;
            return (
              <li key={p.id} className="grid gap-2 py-2.5 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-4">
                <input type="hidden" name="person" value={p.id} />
                <input type="hidden" name={`name:${p.id}`} value={p.short || p.name} />
                <div className="min-w-0 text-sm">
                  <strong>{p.name}</strong>
                  {p.role && <span className="text-muted"> · {p.role}</span>}
                  <span className="block text-xs text-muted">
                    {p.exempt ? (
                      "Esente"
                    ) : slot ? (
                      <>
                        {formatDate(slot.day)}
                        {shifted && <> (slittato dal {formatDate(slot.target, "day-month")})</>}
                      </>
                    ) : unplaced.has(p.id) ? (
                      <span className="text-loss">Nessun allenamento libero da quel giorno</span>
                    ) : (
                      <span className="text-loss">Giorno da impostare</span>
                    )}
                    {p.done && <span className="text-win"> · portate ✓</span>}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <div className="w-24">
                    <Input
                      name={`day:${p.id}`}
                      defaultValue={toDayMonth(p.pasteDay)}
                      placeholder="gg/mm"
                      inputMode="numeric"
                      aria-label={`Giorno delle paste di ${p.name}`}
                    />
                  </div>
                  <Checkbox name={`done:${p.id}`} label="Portate" defaultChecked={p.done} />
                  <Checkbox name={`exempt:${p.id}`} label="Esente" defaultChecked={p.exempt} />
                </div>
              </li>
            );
          })}
        </ul>
      </ActionForm>
    </AdminSection>
  );
}

/** Paste extra (espulsione, tecnico…): anche più di una per persona, anche portate insieme. */
function PasteExtras({ team }: { team: NonNullable<Awaited<ReturnType<typeof getTeamArea>>> }) {
  const today = new Date().toISOString().slice(0, 10);
  const plan = planPaste(team.people, team.setup);
  // proposta: il primo allenamento da oggi senza paste
  const suggested = plan.freeDays.find((d) => d >= today) ?? plan.trainingDays.find((d) => d >= today) ?? today;
  const short = new Map(team.people.map((p) => [p.id, p.short || p.name]));
  const people = [...team.people].sort((a, b) => (a.short || a.name).localeCompare(b.short || b.name));
  return (
    <AdminSection
      title="Paste extra"
      description="Oltre al turno dell'anno: per un'espulsione, un tecnico o una festa. Si possono scegliere più persone (paste insieme) e la stessa persona può averne più di una. Il giorno è fisso: i turni normali non si spostano."
    >
      {team.extras.length > 0 && (
        <ul className="divide-y divide-border/60">
          {team.extras.map((x) => (
            <li key={x.id} className="space-y-2 py-3">
              <p className="text-sm">
                <strong>{joinNames(x.personIds.map((id) => short.get(id) ?? "?"))}</strong>
                <span className="text-muted"> · {formatDate(x.day)}</span>
                {x.done && <span className="text-win"> · portate ✓</span>}
              </p>
              <ActionForm action={updatePasteExtra} submitLabel="Salva">
                <input type="hidden" name="id" value={x.id} />
                <Grid cols={2}>
                  <Field label="Giorno">
                    <Input type="date" name="day" defaultValue={x.day} required />
                  </Field>
                  <Field label="Motivo">
                    <Input name="reason" defaultValue={x.reason ?? ""} maxLength={80} placeholder="es. espulsione" />
                  </Field>
                </Grid>
                <Checkbox name="done" label="Portate" defaultChecked={x.done} />
              </ActionForm>
              <form action={deletePasteExtra.bind(null, x.id)}>
                <ConfirmButton message="Togliere queste paste extra?">Elimina</ConfirmButton>
              </form>
            </li>
          ))}
        </ul>
      )}
      <ActionForm action={addPasteExtra} submitLabel="Aggiungi paste extra">
        <input type="hidden" name="season_id" value={team.season.id} />
        <Grid cols={2}>
          <Field label="Giorno" hint="Proposto: il primo allenamento libero da oggi.">
            <Input type="date" name="day" defaultValue={suggested} required />
          </Field>
          <Field label="Motivo">
            <Input name="reason" maxLength={80} placeholder="es. espulsione, tecnico" />
          </Field>
        </Grid>
        <fieldset>
          <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">Chi le porta</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {people.map((p) => (
              <Checkbox key={p.id} name="people" value={p.id} label={p.short || p.name} />
            ))}
          </div>
        </fieldset>
      </ActionForm>
    </AdminSection>
  );
}
