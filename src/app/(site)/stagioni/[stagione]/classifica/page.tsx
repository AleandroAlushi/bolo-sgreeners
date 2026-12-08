import type { Metadata } from "next";
import { Suspense } from "react";
import { GroupSwitcher } from "@/components/group-switcher";
import { LoadingBlock } from "@/components/loading";
import { MatchRow } from "@/components/match";
import { PlayoffPath } from "@/components/playoff-path";
import { StandingsTable } from "@/components/standings";
import { EmptyState, MoreLink, Notice, SectionTitle } from "@/components/ui";
import { getCompetitionGroups, type CompetitionGroup } from "@/lib/data/groups";
import { getLeagueResults, getSeasonMatches } from "@/lib/data/matches";
import { resolveSeason } from "@/lib/data/params";
import { getSeasonStandings, type CompetitionStandings } from "@/lib/data/standings";
import { playoffFormat } from "@/lib/domain/playoff";

export async function generateMetadata({ params }: PageProps<"/stagioni/[stagione]/classifica">): Promise<Metadata> {
  const { stagione } = await params;
  return { title: `Classifica ${stagione}`, description: `Classifiche della stagione ${stagione} dei Bolo Sgreeners.` };
}

/** Un altro girone (dalle tabelle csi_group_*) nella stessa forma della nostra classifica. */
function groupAsStandings(base: CompetitionStandings, g: CompetitionGroup): CompetitionStandings {
  return {
    ...base,
    rule: null,
    mode: "group",
    discrepancies: [],
    officialSource: null,
    rows: g.rows.map((r) => ({
      team_id: r.key,
      name: r.name,
      is_own_team: r.isOwn,
      position: r.position,
      played: r.played,
      wins: r.wins,
      losses: r.losses,
      ot_losses: r.otLosses,
      points: r.points,
      points_for: r.pointsFor,
      points_against: r.pointsAgainst,
      point_diff: r.pointDiff,
      extra: { quoziente_totale: r.quotient },
    })),
    logos: Object.fromEntries(g.rows.filter((r) => r.logo).map((r) => [r.key, r.logo!])),
    shortNames: Object.fromEntries(g.rows.map((r) => [r.key, r.shortName])),
    slugs: {},
    pointsFromResults: g.pointsFixed,
  };
}

async function Standings({ params }: { params: Promise<{ stagione: string }> }) {
  const season = await resolveSeason(params);
  const [standings, matches, league, groups] = await Promise.all([
    getSeasonStandings(season.id),
    getSeasonMatches(season.id),
    getLeagueResults(season.id),
    getCompetitionGroups(season.id),
  ]);
  if (standings.length === 0) return <EmptyState title="Nessuna classifica">Per questa stagione non ci sono ancora competizioni.</EmptyState>;
  return (
    <div className="space-y-10">
      {standings.map((s) => {
        const record = season.records.find((r) => r.competition_id === s.competition.id);
        const format = playoffFormat(season.slug, s.competition.slug);
        const compGroups = groups[s.competition.id] ?? [];
        const hasTable = s.mode === "computed" || s.mode === "official";
        const ownTable = (
          <>
            <StandingsTable data={s} seasonSlug={season.slug} format={format} />
            <p className="mt-2 text-xs text-muted">Tocca una squadra per vedere la sua scheda.</p>
          </>
        );
        const ownIndex = compGroups.findIndex((g) => g.isOwn);
        return (
          <div key={s.competition.id} className="space-y-10">
            <section>
              <SectionTitle
                eyebrow={s.competition.kind === "playoff" ? "Playoff" : s.competition.kind === "poule" ? "Poule" : "Regular season"}
                action={
                  league.some((r) => r.competition_id === s.competition.id) ? (
                    <MoreLink href={`/stagioni/${season.slug}/calendario#giornate`}>Giornate</MoreLink>
                  ) : undefined
                }
              >
                {s.competition.name}
              </SectionTitle>
              {hasTable && compGroups.length > 1 && ownIndex >= 0 ? (
                // la nostra classifica (con le schede delle squadre) + gli altri gironi dalla tendina
                <GroupSwitcher
                  initial={ownIndex}
                  options={compGroups.map((g) => ({ label: g.name, own: g.isOwn }))}
                  panels={compGroups.map((g) => (g.isOwn ? <div key={g.name}>{ownTable}</div> : <StandingsTable key={g.name} data={groupAsStandings(s, g)} format={format} />))}
                />
              ) : hasTable ? (
                ownTable
              ) : s.mode === "own-only" && s.competition.kind === "playoff" ? (
                <div className="card divide-y divide-border/60 p-1">
                  {matches
                    .filter((m) => m.competition_id === s.competition.id)
                    .map((m) => (
                      <MatchRow key={m.id} match={m} showPhase={false} />
                    ))}
                </div>
              ) : s.mode === "own-only" ? (
                <div className="space-y-3">
                  <Notice>
                    Classifica non ancora disponibile: nel database ci sono solo le partite dei Bolo Sgreeners
                    {record ? ` (record ${record.wins}-${record.losses}, ${record.points_for}-${record.points_against})` : ""}. Per
                    vederla serve importare la classifica ufficiale CSI o il calendario completo.
                  </Notice>
                </div>
              ) : (
                <EmptyState title="Nessun dato">Non ci sono ancora partite per questa competizione.</EmptyState>
              )}
            </section>
            {format && compGroups.length > 1 && <PlayoffPath format={format} groups={compGroups} />}
          </div>
        );
      })}
    </div>
  );
}

export default function StandingsPage(props: PageProps<"/stagioni/[stagione]/classifica">) {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <Standings params={props.params} />
    </Suspense>
  );
}
