import type { Metadata } from "next";
import { Suspense } from "react";
import { LeagueRounds } from "@/components/league-rounds";
import { LoadingBlock } from "@/components/loading";
import { CalendarTabs } from "@/components/calendar-tabs";
import { EmptyState } from "@/components/ui";
import { resolveSeason } from "@/lib/data/params";
import { getRoundMatches } from "@/lib/data/rounds";

export async function generateMetadata({ params }: PageProps<"/stagioni/[stagione]/giornate">): Promise<Metadata> {
  const { stagione } = await params;
  return { title: `Giornate ${stagione}`, description: `Tutti i risultati del girone dei Bolo Sgreeners, giornata per giornata, nella stagione ${stagione}.` };
}

async function Rounds({ params }: { params: Promise<{ stagione: string }> }) {
  const season = await resolveSeason(params);
  const results = await getRoundMatches(season.id, season.slug);
  return (
    <div className="space-y-4">
      <div className="scena">
        <CalendarTabs season={season.slug} active="giornate" />
      </div>
      {results.length === 0 ? (
        <EmptyState title="Giornate non disponibili">Per questa stagione non ci sono i risultati del girone.</EmptyState>
      ) : (
        <LeagueRounds results={results} competitions={season.competitions.map((c) => ({ id: c.id, name: c.name }))} />
      )}
    </div>
  );
}

export default function RoundsPage(props: PageProps<"/stagioni/[stagione]/giornate">) {
  return (
    <Suspense fallback={<LoadingBlock rows={8} />}>
      <Rounds params={props.params} />
    </Suspense>
  );
}
