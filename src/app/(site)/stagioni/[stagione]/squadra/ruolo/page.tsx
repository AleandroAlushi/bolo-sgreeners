import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/loading";
import { RosterGrid } from "@/components/roster-grid";
import { Court } from "@/components/scene/court";
import { TeamTabs } from "@/components/team-tabs";
import { EmptyState } from "@/components/ui";
import { resolveSeason } from "@/lib/data/params";
import { getSeasonRoster } from "@/lib/data/players";
import { getSeasons } from "@/lib/data/seasons";
import { activeRoster, hasRoles, roleLineups, rosterItems } from "@/lib/domain/squad";

export async function generateMetadata({ params }: PageProps<"/stagioni/[stagione]/squadra/ruolo">): Promise<Metadata> {
  const { stagione } = await params;
  return { title: `Squadra per ruolo ${stagione}`, description: `I Bolo Sgreeners ${stagione} in campo, ruolo per ruolo.` };
}

/** La squadra sul campo di casa, un ruolo alla volta. Chi non ha un ruolo (o un posto) resta sotto, in figurina. */
async function ByRole({ params }: { params: Promise<{ stagione: string }> }) {
  const [season, seasons] = await Promise.all([resolveSeason(params), getSeasons()]);
  const roster = activeRoster(await getSeasonRoster(season.id));
  const roles = hasRoles(roster);
  const lineups = roles ? roleLineups(roster) : [];
  const placed = new Set(lineups.flatMap((l) => l.players.map((p) => p.slug)));
  const others = roster.filter((p) => !placed.has(p.player_slug!));
  return (
    <>
      <TeamTabs seasonSlug={season.slug} active="ruolo" roles={roles} />
      {roles && <Court lineups={lineups} title="La squadra in campo, ruolo per ruolo" />}
      {roster.length === 0 && <EmptyState title="Roster non disponibile">I giocatori di questa stagione non sono ancora stati inseriti.</EmptyState>}
      {others.length > 0 && (
        <div className={roles ? "mt-8" : undefined}>
          <RosterGrid items={rosterItems(others, season.slug, seasons.map((s) => s.slug).sort()[0])} />
        </div>
      )}
    </>
  );
}

export default function ByRolePage(props: PageProps<"/stagioni/[stagione]/squadra/ruolo">) {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <ByRole params={props.params} />
    </Suspense>
  );
}
