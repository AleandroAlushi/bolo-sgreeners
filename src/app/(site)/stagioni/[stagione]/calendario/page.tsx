import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarTabs } from "@/components/calendar-tabs";
import { CalendarView } from "@/components/calendar-view";
import { LoadingBlock } from "@/components/loading";
import { SeasonCalendarButton } from "@/components/match-actions";
import { BounceCalendar } from "@/components/scene/bounce-calendar";
import { sceneGames } from "@/components/scene/games";
import { EmptyState } from "@/components/ui";
import { getLeagueResults, getSeasonMatches } from "@/lib/data/matches";
import { resolveSeason } from "@/lib/data/params";
import { getSeasonStandings, teamShortNames } from "@/lib/data/standings";

export async function generateMetadata({ params }: PageProps<"/stagioni/[stagione]/calendario">): Promise<Metadata> {
  const { stagione } = await params;
  return { title: `Calendario ${stagione}`, description: `Calendario e risultati dei Bolo Sgreeners nella stagione ${stagione}.` };
}

async function Calendar({ params }: { params: Promise<{ stagione: string }> }) {
  const season = await resolveSeason(params);
  const [matches, league, standings] = await Promise.all([getSeasonMatches(season.id), getLeagueResults(season.id), getSeasonStandings(season.id)]);
  const games = sceneGames(matches, standings.find((s) => s.competition.kind === "regular_season")?.shortNames);
  const tabs = league.length > 0 ? <CalendarTabs season={season.slug} active="calendario" /> : null;
  if (matches.length === 0 && tabs)
    return (
      <div className="space-y-4">
        {tabs}
        <EmptyState title="Calendario non disponibile">Le partite di questa stagione non sono ancora state inserite.</EmptyState>
      </div>
    );
  if (matches.length === 0) return <EmptyState title="Calendario non disponibile">Le partite di questa stagione non sono ancora state inserite.</EmptyState>;
  return (
    <div className="space-y-4">
      {games.length > 1 && <BounceCalendar games={games} />}
      {tabs}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Tutte le partite dei Bolo Sgreeners, anche nel tuo calendario.</p>
        <SeasonCalendarButton path={`/ics/stagione/${season.slug}`} />
      </div>
      <CalendarView matches={matches} names={teamShortNames(standings)} />
    </div>
  );
}

export default function CalendarPage(props: PageProps<"/stagioni/[stagione]/calendario">) {
  return (
    <Suspense fallback={<LoadingBlock rows={8} />}>
      <Calendar params={props.params} />
    </Suspense>
  );
}
