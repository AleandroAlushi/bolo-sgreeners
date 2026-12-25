import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/loading";
import { RosterGrid } from "@/components/roster-grid";
import { jerseyName } from "@/components/scene/jersey";
import { JerseyLine, type HungJersey } from "@/components/scene/jersey-line";
import { Room } from "@/components/scene/room";
import { TeamTabs } from "@/components/team-tabs";
import { EmptyState, SectionTitle } from "@/components/ui";
import { resolveSeason } from "@/lib/data/params";
import { getSeasonRoster, getSeasonStaff } from "@/lib/data/players";
import { getSeasons } from "@/lib/data/seasons";
import { activeRoster, hasRoles, rosterItems, staffPrint } from "@/lib/domain/squad";

export async function generateMetadata({ params }: PageProps<"/stagioni/[stagione]/squadra">): Promise<Metadata> {
  const { stagione } = await params;
  return { title: `Squadra ${stagione}`, description: `Roster e staff dei Bolo Sgreeners nella stagione ${stagione}.` };
}

async function Roster({ params }: { params: Promise<{ stagione: string }> }) {
  const [season, seasons] = await Promise.all([resolveSeason(params), getSeasons()]);
  // il roster contiene già solo chi ha giocato, più le eccezioni indicate dalla squadra (import storico)
  const [all, staff] = await Promise.all([getSeasonRoster(season.id), getSeasonStaff(season.id)]);
  const roster = activeRoster(all);
  const firstSeason = seasons.map((s) => s.slug).sort()[0];
  const jerseys: HungJersey[] = roster
    .filter((p) => p.jersey_number && p.player_slug)
    .sort((a, b) => Number(a.jersey_number) - Number(b.jersey_number) || b.jersey_number!.length - a.jersey_number!.length)
    .map((p) => ({ id: p.player_slug!, href: `/giocatori/${p.player_slug}`, number: p.jersey_number!, name: jerseyName(p.player_slug!, p.last_name!) }));
  // dopo le maglie, le magliette dello staff: una a testa, con il primo ruolo
  const shirts: HungJersey[] = staff
    .filter((s, i) => staff.findIndex((x) => x.staff_id === s.staff_id) === i)
    .map((s) => ({
      id: `staff-${s.staff_id}`,
      href: s.player_slug ? `/giocatori/${s.player_slug}` : `/stagioni/${season.slug}/squadra/staff`,
      staff: staffPrint(s.role ?? ""),
      name: s.last_name!,
    }));
  return (
    <>
      <TeamTabs seasonSlug={season.slug} active="roster" roles={hasRoles(roster)} />
      {roster.length === 0 ? (
        <EmptyState title="Roster non disponibile">I giocatori di questa stagione non sono ancora stati inseriti.</EmptyState>
      ) : (
        <RosterGrid items={rosterItems(roster, season.slug, firstSeason)} />
      )}
      {jerseys.length > 2 && (
        <section className="mt-10">
          <SectionTitle eyebrow={shirts.length > 0 ? "Giocatori e staff" : undefined}>Lo spogliatoio</SectionTitle>
          <div className="finestra spogliatoio">
            <Room />
            <JerseyLine jerseys={[...jerseys, ...shirts]} />
          </div>
        </section>
      )}
      <p className="mt-6">
        <Link href="/giocatori" className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline">
          Tutti gli Sgreeners di sempre
        </Link>
      </p>
    </>
  );
}

export default function SquadPage(props: PageProps<"/stagioni/[stagione]/squadra">) {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <Roster params={props.params} />
    </Suspense>
  );
}
