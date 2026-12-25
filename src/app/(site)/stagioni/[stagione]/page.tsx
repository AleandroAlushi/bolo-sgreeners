import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/loading";
import { MatchRow } from "@/components/match";
import { sceneGames } from "@/components/scene/games";
import { Roll } from "@/components/scene/roll";
import { SeasonBridge } from "@/components/scene/season-bridge";
import { LeaderList } from "@/components/stats";
import { StatsGate } from "@/components/stats-lock";
import { EmptyState, MoreLink, SectionTitle, StatCard } from "@/components/ui";
import { getSeasonMatches } from "@/lib/data/matches";
import { resolveSeason } from "@/lib/data/params";
import { getSeason } from "@/lib/data/seasons";
import { getSeasonStandings } from "@/lib/data/standings";
import { getSeasonStats, getStatDefinitions } from "@/lib/data/stats";
import { formatNumber } from "@/lib/domain/format";
import type { TotalsRow } from "@/lib/domain/stats";

export async function generateMetadata({ params }: PageProps<"/stagioni/[stagione]">): Promise<Metadata> {
  const { stagione } = await params;
  const season = await getSeason(stagione);
  return season
    ? { title: `Stagione ${season.slug}`, description: `Bolo Sgreeners ${season.slug}: record ${season.wins}-${season.losses}, risultati, classifiche e statistiche.` }
    : { title: "Stagione non trovata" };
}

async function Overview({ params }: { params: Promise<{ stagione: string }> }) {
  const season = await resolveSeason(params);
  const [matches, stats, defs, standings] = await Promise.all([
    getSeasonMatches(season.id),
    getSeasonStats(season.id),
    getStatDefinitions(),
    getSeasonStandings(season.id),
  ]);
  const base = `/stagioni/${season.slug}`;
  const games = sceneGames(matches, standings.find((s) => s.competition.kind === "regular_season")?.shortNames);
  if (season.competitions.length === 0 && matches.length === 0) {
    return (
      <EmptyState title="Stagione senza dati">
        {season.notes ?? "Calendario, risultati e statistiche di questa stagione non sono ancora stati importati."}
      </EmptyState>
    );
  }
  const recent = matches.filter((m) => m.involves_own_team && m.own_result).slice(-5).reverse();
  const rows = stats.seasonTotals.filter((t) => t.basis === "match_data") as TotalsRow[];
  const leaderDefs = ["ppg", "rpg", "apg", "spg", "bpg"].map((k) => defs.find((d) => d.key === k)).filter((d) => d !== undefined);

  return (
    <div className="space-y-10">
      {games.length > 0 && (
        <section className="scena panoramica">
          <SeasonBridge games={games} />
        </section>
      )}
      <div className="cifre-giro pannello">
        <StatCard label="Record" value={`${season.wins}-${season.losses}`} hint={`${season.played} partite giocate`} accent="primary" />
        <StatCard label="Punti fatti" value={season.pointsFor} hint={`${formatNumber(season.played ? season.pointsFor / season.played : null, 1)} a partita`} />
        <StatCard label="Punti subiti" value={season.pointsAgainst} hint={`${formatNumber(season.played ? season.pointsAgainst / season.played : null, 1)} a partita`} />
        <StatCard
          label="Differenza"
          value={season.pointsFor - season.pointsAgainst > 0 ? `+${season.pointsFor - season.pointsAgainst}` : season.pointsFor - season.pointsAgainst}
          accent="secondary"
        />
      </div>

      <section>
        <SectionTitle>Il cammino</SectionTitle>
        <ol className="cammino pannello">
          {season.competitions.map((c) => {
            const r = season.records.find((x) => x.competition_id === c.id);
            return (
              <li key={c.id}>
                <span>
                  <b className="display">{c.name}</b>
                  {c.kind === "regular_season" ? "Regular season" : c.kind === "playoff" ? "Playoff" : c.kind === "poule" ? "Poule" : c.kind}
                  {r && r.played ? `, ${r.points_for} punti fatti e ${r.points_against} subiti` : ""}
                </span>
                <strong className="display">{r ? <Roll text={`${r.wins}-${r.losses}`} /> : "–"}</strong>
              </li>
            );
          })}
        </ol>
      </section>

      {recent.length > 0 && (
        <section>
          <SectionTitle action={<MoreLink href={`${base}/calendario`}>Calendario completo</MoreLink>}>
            Ultime partite
          </SectionTitle>
          <div className="pannello">
            {recent.map((m) => (
              <MatchRow key={m.id} match={m} />
            ))}
          </div>
        </section>
      )}

      {rows.length > 0 && leaderDefs.length > 0 && (
        <section>
          <SectionTitle action={<MoreLink href={`${base}/statistiche`}>Statistiche</MoreLink>}>
            I migliori
          </SectionTitle>
          <StatsGate>
            <LeaderList defs={leaderDefs} rows={rows} players={stats.players} />
          </StatsGate>
        </section>
      )}
    </div>
  );
}

export default function SeasonPage(props: PageProps<"/stagioni/[stagione]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Overview params={props.params} />
    </Suspense>
  );
}
