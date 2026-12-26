import type { Metadata } from "next";
import { Suspense } from "react";
import { FullTable } from "@/components/full-table";
import { GroupSwitcher } from "@/components/group-switcher";
import { LoadingBlock } from "@/components/loading";
import { MatchRow, TeamBadge } from "@/components/match";
import { PlayoffPath } from "@/components/playoff-path";
import { StandingsBoard } from "@/components/scene/standings-board";
import { StandingsTable, ZONE_COLOR, ZoneLegend } from "@/components/standings";
import { EmptyState, MoreLink, SectionTitle } from "@/components/ui";
import { getCompetitionGroups, type CompetitionGroup } from "@/lib/data/groups";
import { getLeagueResults, getSeasonMatches } from "@/lib/data/matches";
import { resolveSeason } from "@/lib/data/params";
import { getSeasonStandings, type CompetitionStandings } from "@/lib/data/standings";
import { playoffFormat, zoneOf } from "@/lib/domain/playoff";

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

/**
 * Classifica generale di tutti i gironi: le squadre non hanno giocato lo stesso numero di partite,
 * quindi si ordina per punti a partita, poi per rapporto punti fatti/subiti, poi per punti fatti.
 */
function overallStandings(base: CompetitionStandings, groups: CompetitionGroup[]): CompetitionStandings {
  const all = groups.flatMap((g) => g.rows.map((r) => ({ r, letter: g.name.match(/Girone\s+(\S+)/i)?.[1]?.toUpperCase() ?? g.name })));
  const ppg = (x: (typeof all)[number]) => (x.r.played ? x.r.points / x.r.played : 0);
  const ratio = (x: (typeof all)[number]) => (x.r.pointsAgainst ? x.r.pointsFor / x.r.pointsAgainst : 0);
  all.sort((a, b) => ppg(b) - ppg(a) || ratio(b) - ratio(a) || b.r.pointsFor - a.r.pointsFor || a.r.name.localeCompare(b.r.name, "it"));
  const merged = groupAsStandings(base, { name: "Generale", isOwn: false, pointsFixed: groups.some((g) => g.pointsFixed), asOf: null, rows: all.map((x) => x.r) });
  return {
    ...merged,
    rows: merged.rows.map((row, i) => ({
      ...row,
      position: i + 1,
      extra: { ...row.extra, girone: all[i].letter, posizione_girone: all[i].r.position, punti_partita: ppg(all[i]) },
    })),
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
  const race = standings.find((s) => s.mode === "computed" || s.mode === "official");
  const raceFormat = race ? playoffFormat(season.slug, race.competition.slug) : null;
  return (
    <div className="space-y-10">
      {race && race.rows.length > 1 && (
        <StandingsBoard
          legend={raceFormat ? <ZoneLegend format={raceFormat} /> : null}
          teams={race.rows.map((r) => {
            const name = race.shortNames[r.team_id] ?? r.name;
            return {
              id: r.team_id,
              name: r.is_own_team ? "Bolo Sgreeners" : name,
              badge: <TeamBadge name={name} own={r.is_own_team} logo={race.logos[r.team_id]} size={r.is_own_team ? 52 : 38} />,
              own: r.is_own_team,
              zone: zoneOf(raceFormat, r.position) ? ZONE_COLOR[zoneOf(raceFormat, r.position)!.key] : null,
              position: r.position,
              points: r.points,
              record: `${r.wins} ${r.wins === 1 ? "vinta" : "vinte"}, ${r.losses} ${r.losses === 1 ? "persa" : "perse"}`,
              href: r.is_own_team ? `/stagioni/${season.slug}/squadra` : race.slugs[r.team_id] ? `/stagioni/${season.slug}/classifica/${race.slugs[r.team_id]}` : null,
            };
          })}
        />
      )}
      {standings.map((s) => {
        const format = playoffFormat(season.slug, s.competition.slug);
        const compGroups = groups[s.competition.id] ?? [];
        const hasTable = s.mode === "computed" || s.mode === "official";
        const ownTable = (
          <>
            <StandingsTable data={s} seasonSlug={season.slug} format={format} />
          </>
        );
        const ownIndex = compGroups.findIndex((g) => g.isOwn);
        const withGroups = hasTable && compGroups.length > 1 && ownIndex >= 0;
        // le giornate sono solo quelle del nostro girone: il link compare solo con il nostro girone scelto
        const giornate = league.some((r) => r.competition_id === s.competition.id) ? (
          <MoreLink href={`/stagioni/${season.slug}/giornate`}>Giornate</MoreLink>
        ) : null;
        return (
          <div key={s.competition.id} className="space-y-10">
            <section>
              <SectionTitle
                eyebrow={s.competition.kind === "playoff" ? "Playoff" : s.competition.kind === "poule" ? "Poule" : "Regular season"}
                action={withGroups ? undefined : giornate}
              >
                {s.competition.name}
              </SectionTitle>
              {(() => {
                const table = withGroups ? (
                // la nostra classifica (con le schede delle squadre) + gli altri gironi dalla tendina
                <GroupSwitcher
                  initial={ownIndex}
                  ownAction={giornate}
                  options={[...compGroups.map((g) => ({ label: g.name, own: g.isOwn })), { label: "Classifica generale", own: false }]}
                  panels={[
                    ...compGroups.map((g) => (g.isOwn ? <div key={g.name}>{ownTable}</div> : <StandingsTable key={g.name} data={groupAsStandings(s, g)} format={format} />)),
                    <StandingsTable key="generale" data={overallStandings(s, compGroups)} seasonSlug={season.slug} format={format} />,
                  ]}
                />
              ) : hasTable ? (
                ownTable
              ) : s.mode === "own-only" ? (
                <div>
                  {matches
                    .filter((m) => m.competition_id === s.competition.id)
                    .map((m) => (
                      <MatchRow key={m.id} match={m} showPhase={false} />
                    ))}
                </div>
              ) : (
                <EmptyState title="Nessun dato">Non ci sono ancora partite per questa competizione.</EmptyState>
              );
                // sopra c'è già il tabellone con la stessa classifica: sul telefono la tabella si apre con un tocco
                return s === race && hasTable ? <FullTable label={withGroups ? "Tabella completa e altri gironi" : "Tabella completa"}>{table}</FullTable> : table;
              })()}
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
