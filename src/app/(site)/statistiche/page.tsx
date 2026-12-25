import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/loading";
import { ALL_TIME, SeasonSelector } from "@/components/navigation";
import { TeamRecords } from "@/components/records";
import { Court } from "@/components/scene/court";
import { StatsExplorer } from "@/components/stats-explorer";
import { StatsGate } from "@/components/stats-lock";
import { EmptyState, SectionTitle } from "@/components/ui";
import { getSeasonRoster } from "@/lib/data/players";
import { getSeasons } from "@/lib/data/seasons";
import { getAllTimeStats, getRecordsData, getStatDefinitions } from "@/lib/data/stats";
import { averageLineups, leadersLineup } from "@/lib/domain/lineups";
import { publicMediaUrl, videoPosterUrl } from "@/lib/media";
import { recordScopes, teamGameRecords } from "@/lib/domain/records";
import type { TotalsRow } from "@/lib/domain/stats";

export const metadata: Metadata = {
  title: "Statistiche all time",
  description: "Leader e statistiche di tutti i giocatori Bolo Sgreeners in tutte le stagioni.",
};

async function Header() {
  const seasons = await getSeasons();
  return (
    <div className="insegna">
      <div className="flex items-end justify-between gap-3">
        <h1 className="display murale whitespace-nowrap text-[clamp(2rem,11.2vw,3rem)] leading-[0.9] sm:text-6xl">
          Statistiche<span className="sr-only"> di sempre</span>
        </h1>
        <SeasonSelector seasons={seasons.map((s) => ({ slug: s.slug, label: s.label }))} current={ALL_TIME} />
      </div>
    </div>
  );
}

async function Stats() {
  const [stats, defs, recordsData, seasons] = await Promise.all([getAllTimeStats(), getStatDefinitions(), getRecordsData(), getSeasons()]);
  if (stats.careerTotals.length === 0) {
    return <EmptyState title="Statistiche non disponibili">Non ci sono ancora statistiche dei giocatori.</EmptyState>;
  }
  // ruolo e foto dell'ultima stagione giocata da ognuno
  const rosters = (await Promise.all([...seasons].sort((a, b) => b.slug.localeCompare(a.slug)).map((s) => getSeasonRoster(s.id)))).flat();
  const lineups = averageLineups(defs, stats.careerTotals as TotalsRow[], (id) => {
    const r = rosters.find((x) => x.player_id === id);
    const photo = rosters.find((x) => x.player_id === id && x.season_photo_path)?.season_photo_path;
    return r?.player_slug ? { slug: r.player_slug, name: r.nickname ?? r.last_name ?? "", role: r.role, photo: videoPosterUrl(r.season_video_path) ?? publicMediaUrl(photo ?? r.photo_path) } : null;
  });
  const leaders = leadersLineup(lineups);
  return (
    <div className="space-y-6">
      {lineups.length > 0 && <Court lineups={leaders ? [leaders, ...lineups] : lineups} title="I migliori di sempre" />}
      <StatsExplorer
        defs={defs}
        seasonRows={stats.careerTotals as TotalsRow[]}
        competitionRows={stats.phaseTotals}
        competitions={stats.phases}
        players={stats.players}
        allLabel="Tutte le fasi"
        records={recordsData.lines.length > 0 ? <AllTimeRecords data={recordsData} /> : undefined}
      />
    </div>
  );
}

/** Record di sempre, con il selettore delle stagioni. */
function AllTimeRecords({ data: recordsData }: { data: Awaited<ReturnType<typeof getRecordsData>> }) {
  return (
    <section>
      <SectionTitle icon="coppa" eyebrow="Migliori prestazioni in una partita">Record di squadra</SectionTitle>
      <TeamRecords
        scopes={recordScopes(recordsData.lines, 3)}
        games={Object.fromEntries(
          ["sempre", ...new Set(recordsData.matches.map((m) => m.season_slug))].map((id) => [
            id,
            teamGameRecords(id === "sempre" ? recordsData.matches : recordsData.matches.filter((m) => m.season_slug === id)),
          ]),
        )}
      />
    </section>
  );
}

export default function AllTimeStatsPage() {
  return (
    <>
      <Suspense fallback={<div className="insegna" />}>
        <Header />
      </Suspense>
      <Suspense fallback={<LoadingBlock rows={6} />}>
        <StatsGate>
          <Stats />
        </StatsGate>
      </Suspense>
    </>
  );
}
