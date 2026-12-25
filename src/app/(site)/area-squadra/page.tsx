import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/loading";
import { PasteShare } from "@/components/paste-share";
import { TeamCalendar } from "@/components/team-calendar";
import { Icona } from "@/components/scene/icona";
import { Notice, PageHeader, SectionTitle } from "@/components/ui";
import { signOutTeam } from "@/lib/admin/actions";
import { formatDate, formatMonthYear } from "@/lib/domain/format";
import { planPaste, withExtras, type PasteSlot } from "@/lib/domain/paste";
import { pasteMessage } from "@/lib/domain/paste-message";
import { buildTeamCalendar } from "@/lib/domain/team-calendar";
import { requireTeamSession } from "@/lib/team/auth";
import { getTeamArea, type TeamPerson } from "@/lib/team/data";

export const metadata: Metadata = { title: "Area squadra", robots: { index: false } };

const fmtWeekday = new Intl.DateTimeFormat("it-IT", { weekday: "short", timeZone: "UTC" });
const weekday = (iso: string) => fmtWeekday.format(new Date(`${iso}T12:00:00Z`)).replace(".", "");
const isoWeekday = (iso: string) => ((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
const MONTHS = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];

function SlotRow({ slot, person, next, today }: { slot: PasteSlot; person?: TeamPerson; next?: boolean; today: string }) {
  const past = slot.day < today;
  return (
    <li className="turno" data-fatto={slot.done || undefined} data-prossimo={next || undefined}>
      <span className="turno-data">
        <b className="display">{Number(slot.day.slice(8))}</b>
        {weekday(slot.day)}
      </span>
      <span className="turno-chi">
        <b>{person?.short ?? slot.name}</b>
        {slot.extra ? `Paste extra${slot.extra.reason ? `: ${slot.extra.reason}` : ""}` : slot.name}
      </span>
      {slot.done ? (
        <span className="turno-stato text-primary">Portate</span>
      ) : next ? (
        <Icona name="cornetto" size={44} />
      ) : past ? (
        <span className="turno-stato text-loss">Da recuperare</span>
      ) : null}
    </li>
  );
}

async function TeamArea() {
  const session = await requireTeamSession();
  const signOut = (
    <form action={signOutTeam}>
      <button className="min-h-11 font-semibold hover:underline">Esci</button>
    </form>
  );
  if (!session.isMember) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <PageHeader title="Area squadra" />
        <Notice tone="warning">
          L&apos;account <strong>{session.user.email}</strong> non è abilitato all&apos;area squadra. Chiedi all&apos;admin di attivarlo.
        </Notice>
        {signOut}
      </div>
    );
  }
  const area = await getTeamArea(session.supabase);
  if (!area) return <Notice>Nessuna stagione in archivio.</Notice>;
  const today = new Date().toISOString().slice(0, 10);
  const plan = planPaste(area.people, area.setup);
  const person = new Map(area.people.map((p) => [p.id, p]));
  // turni normali più le paste extra (espulsioni, tecnici…), in ordine di giorno
  const slots = withExtras(plan.slots, area.extras, (id) => person.get(id)?.short);
  const next = slots.find((x) => !x.done && x.day >= today);
  const nextTimes = next ? area.times[String(isoWeekday(next.day))] : undefined;
  const doneCount = slots.filter((x) => x.done).length;
  const byMonth = new Map<string, PasteSlot[]>();
  for (const x of slots) byMonth.set(x.day.slice(0, 7), [...(byMonth.get(x.day.slice(0, 7)) ?? []), x]);

  const message = pasteMessage({
    season: area.season.slug,
    slots,
    short: (id) => person.get(id)?.short ?? "",
    link: `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://bolo-sgreeners.vercel.app"}/area-squadra`,
  });

  const events = buildTeamCalendar({
    setup: area.setup,
    times: area.times,
    matches: area.matches,
    people: area.people,
    slots,
  });

  // compleanni da gennaio a dicembre, divisi per mese
  const birthdays = area.people
    .filter((p) => p.birthDate)
    .sort((a, b) => a.birthDate!.slice(5).localeCompare(b.birthDate!.slice(5)) || a.short.localeCompare(b.short));
  const birthdayMonths = new Map<number, TeamPerson[]>();
  for (const p of birthdays) {
    const mo = Number(p.birthDate!.slice(5, 7));
    birthdayMonths.set(mo, [...(birthdayMonths.get(mo) ?? []), p]);
  }
  const nextBirthdayId = [...birthdays].sort((a, b) => {
    const up = (p: TeamPerson) => (p.birthDate!.slice(5) >= today.slice(5) ? "0" : "1") + p.birthDate!.slice(5);
    return up(a).localeCompare(up(b));
  })[0]?.id;

  return (
    <div className="space-y-10">
      <PageHeader title="Area squadra" icon="fischietto">
        <span className="flex flex-wrap items-center gap-x-5">
          {area.season.slug}
          {session.isAdmin && (
            <Link href="/admin/area-squadra" className="inline-flex min-h-11 items-center font-semibold hover:underline">
              Impostazioni
            </Link>
          )}
          {signOut}
        </span>
      </PageHeader>

      {area.rosterFrom && (
        <Notice>
          Il roster {area.season.slug} si riempie con i box score delle partite: per ora le paste usano i giocatori del {area.rosterFrom}
          {session.isAdmin ? " (puoi aggiungere i nuovi da Admin → Giocatori e roster)." : "."}
        </Notice>
      )}

      {next && (
        <section className="pannello prossima prossima-paste" aria-label="Prossime paste">
          <Icona name="cornetto" size={104} />
          <div className="min-w-0">
            <p className="font-bold">Prossime paste</p>
            <h2 className="display">{person.get(next.personId)?.short ?? next.name}</h2>
            <p className="prossima-dove">
              {formatDate(next.day, "long")}
              {nextTimes && `, allenamento ${nextTimes[0]}–${nextTimes[1]}`}
            </p>
            {next.extra && <p className="prossima-dove">Paste extra{next.extra.reason && `: ${next.extra.reason}`}</p>}
          </div>
        </section>
      )}

      <section>
        <SectionTitle eyebrow="Allenamenti, partite, paste e compleanni">Calendario</SectionTitle>
        <TeamCalendar events={events} start={area.setup.start} end={area.setup.end} today={today} />
      </section>

      <section>
        <SectionTitle eyebrow={`${doneCount} portate su ${slots.length}`}>Turni delle paste</SectionTitle>
        <p className="mb-4 text-muted">
          Una volta l&apos;anno a testa, negli allenamenti senza partita. Se un giorno diventa di partita, il turno slitta al primo
          allenamento libero.
        </p>
        {slots.length === 0 ? (
          <p className="text-muted">Nessun turno impostato.</p>
        ) : (
          <div className="pannello sm:columns-2 sm:gap-10">
            {[...byMonth.entries()].map(([month, list]) => (
              <div key={month} className="turni-mese">
                <h3 className="display">{formatMonthYear(`${month}-01`)}</h3>
                <ul>
                  {list.map((x) => (
                    <SlotRow key={x.personId} slot={x} person={person.get(x.personId)} next={x === next} today={today} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        <div className="mt-4">
          <PasteShare message={message} />
        </div>
      </section>

      <section>
        <SectionTitle icon="torta" eyebrow="Da gennaio a dicembre">Compleanni</SectionTitle>
        {birthdays.length === 0 ? (
          <p className="text-muted">Nessuna data di nascita inserita.</p>
        ) : (
          <div className="pannello sm:columns-2 sm:gap-10">
            {[...birthdayMonths.entries()].map(([mo, list]) => (
              <div key={mo} className="turni-mese">
                <h3 className="display">{MONTHS[mo - 1]}</h3>
                <ul>
                  {list.map((p) => (
                    <li key={p.id} className="turno" data-prossimo={p.id === nextBirthdayId || undefined}>
                      <span className="turno-data">
                        <b className="display">{Number(p.birthDate!.slice(8))}</b>
                      </span>
                      <span className="turno-chi">
                        <b>{p.playerSlug ? <Link href={`/giocatori/${p.playerSlug}`}>{p.short}</Link> : p.short}</b>
                        {p.name}
                        {p.role && `, ${p.role.toLowerCase()}`}
                      </span>
                      {p.id === nextBirthdayId && <span className="turno-stato text-accent">Prossimo</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function TeamAreaPage() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Area squadra" icon="fischietto" />
          <LoadingBlock rows={6} />
        </>
      }
    >
      <TeamArea />
    </Suspense>
  );
}
