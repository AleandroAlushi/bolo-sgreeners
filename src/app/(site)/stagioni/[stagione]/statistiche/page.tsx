import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/loading";
import { TeamRecords } from "@/components/records";
import { Court } from "@/components/scene/court";
import { StatsExplorer } from "@/components/stats-explorer";
import { StatsGate } from "@/components/stats-lock";
import { ButtonLink, EmptyState, SectionTitle } from "@/components/ui";
import { getSeasonRoster } from "@/lib/data/players";
import { getSeasons } from "@/lib/data/seasons";
import { resolveSeason } from "@/lib/data/params";
import { getRecordsData, getSeasonStats, getStatDefinitions } from "@/lib/data/stats";
import { teamGameRecords, topPerformances } from "@/lib/domain/records";
import { averageLineups, leadersLineup } from "@/lib/domain/lineups";
import { publicMediaUrl, videoPosterUrl } from "@/lib/media";
import type { TotalsRow } from "@/lib/domain/stats";

export async function generateMetadata({ params }: PageProps<"/stagioni/[stagione]/statistiche">): Promise<Metadata> {
  const { stagione } = await params;
  return { title: `Statistiche ${stagione}`, description: `Leader e statistiche dei giocatori Bolo Sgreeners nella stagione ${stagione}.` };
}

async function Stats({ params }: { params: Promise<{ stagione: string }> }) {
  const season = await resolveSeason(params);
  const [stats, defs, recordsData, roster] = await Promise.all([getSeasonStats(season.id), getStatDefinitions(), getRecordsData(), getSeasonRoster(season.id)]);
  const matchRows = stats.seasonTotals.filter((t) => t.basis === "match_data");
  const aggregateRows = stats.seasonTotals.filter((t) => t.basis === "historical_aggregate");
  if (matchRows.length === 0 && aggregateRows.length === 0) {
    const previous = (await getSeasons()).find((s) => s.slug < season.slug && s.played > 0);
    return (
      <EmptyState
        title={season.is_current ? "Stagione appena iniziata" : "Statistiche non disponibili"}
        actions={
          <>
            {previous && <ButtonLink href={`/stagioni/${previous.slug}/statistiche`}>Statistiche {previous.slug}</ButtonLink>}
            <ButtonLink href="/statistiche" variant="outline">
              All time
            </ButtonLink>
          </>
        }
      >
        {season.is_current
          ? "Le statistiche dei giocatori arrivano con il box score della prima partita. Intanto puoi guardare quelle della stagione scorsa o di sempre."
          : "Per questa stagione non ci sono statistiche dei giocatori."}
      </EmptyState>
    );
  }
  // il campo: i primi cinque per ognuna delle cinque medie principali, con le stesse soglie delle classifiche
  const lineups = averageLineups(defs, matchRows as TotalsRow[], (id) => {
    const r = roster.find((x) => x.player_id === id);
    return r?.player_slug
      ? { slug: r.player_slug, name: r.nickname ?? r.last_name ?? "", role: r.role, games: r.games, photo: videoPosterUrl(r.season_video_path) ?? publicMediaUrl(r.season_photo_path ?? r.photo_path) }
      : null;
  });
  // si apre sul migliore di ogni statistica, poi i primi cinque una statistica alla volta
  const leaders = leadersLineup(lineups);
  return (
    <div className="space-y-6">
      {lineups.length > 0 && <Court lineups={leaders ? [leaders, ...lineups] : lineups} title="I migliori della stagione" />}
      <StatsExplorer
        defs={defs}
        seasonRows={matchRows as TotalsRow[]}
        competitionRows={stats.competitionTotals as (TotalsRow & { competition_id: string | null })[]}
        competitions={season.competitions.filter((c) => stats.competitionTotals.some((t) => t.competition_id === c.id)).map((c) => ({ id: c.id, name: c.name }))}
        players={stats.players}
        records={<SeasonRecords seasonSlug={season.slug} data={recordsData} />}
      />
    </div>
  );
}

/** Record della stagione: le migliori prestazioni individuali e le partite della squadra. */
function SeasonRecords({ seasonSlug, data }: { seasonSlug: string; data: Awaited<ReturnType<typeof getRecordsData>> }) {
  const lines = data.lines.filter((l) => l.season_slug === seasonSlug);
  if (lines.length === 0) return null;
  const matches = data.matches.filter((m) => m.season_slug === seasonSlug);
  return (
    <section>
      <SectionTitle icon="coppa" eyebrow="Migliori prestazioni in una partita">Record della stagione</SectionTitle>
      <TeamRecords scopes={[{ id: seasonSlug, label: seasonSlug, records: topPerformances(lines, 3) }]} games={{ [seasonSlug]: teamGameRecords(matches) }} />
    </section>
  );
}

export default function StatsPage(props: PageProps<"/stagioni/[stagione]/statistiche">) {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <StatsGate>
        <Stats params={props.params} />
      </StatsGate>
    </Suspense>
  );
}
