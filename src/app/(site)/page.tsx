import Link from "next/link";
import { LiveBanner } from "@/components/live/live-match";
import { NotifyToggle } from "@/components/notify-toggle";
import { MatchRow, ResultBadge, TeamBadge } from "@/components/match";
import { Countdown } from "@/components/scene/countdown";
import { sceneGames } from "@/components/scene/games";
import { SeasonBridge } from "@/components/scene/season-bridge";
import { LeaderList } from "@/components/stats";
import { StatsGate } from "@/components/stats-lock";
import { EmptyState, MoreLink, SectionTitle } from "@/components/ui";
import { dbReady, getToday } from "@/lib/data/core";
import { getSeasonMatches, lastAndNext } from "@/lib/data/matches";
import { getFeaturedSeason, getSeasons } from "@/lib/data/seasons";
import { getSeasonStandings } from "@/lib/data/standings";
import { getSeasonStats, getStatDefinitions } from "@/lib/data/stats";
import { formatNumber } from "@/lib/domain/format";
import type { TotalsRow } from "@/lib/domain/stats";

export default async function HomePage() {
  if (!dbReady()) {
    return (
      <EmptyState title="Database non configurato">
        Imposta <code>NEXT_PUBLIC_SUPABASE_URL</code> e <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (vedi docs/GESTIONE.md) per vedere i
        dati dei Bolo Sgreeners.
      </EmptyState>
    );
  }
  const { featured } = await getFeaturedSeason();
  if (!featured) return <EmptyState title="Nessuna stagione in archivio">Le stagioni appariranno qui dopo il primo import.</EmptyState>;

  const [matches, stats, defs, standings, today] = await Promise.all([
    getSeasonMatches(featured.id),
    getSeasonStats(featured.id),
    getStatDefinitions(),
    getSeasonStandings(featured.id),
    getToday(),
  ]);
  const { last: lastThisSeason, next } = lastAndNext(matches, today);
  // a inizio stagione lo storico mostra la stagione precedente
  const previous = lastThisSeason ? null : (await getSeasons()).find((s) => s.id !== featured.id && s.played > 0);
  const historyMatches = previous ? await getSeasonMatches(previous.id) : matches;
  const last = lastThisSeason ?? (previous ? lastAndNext(historyMatches, today).last : null);
  const historySlug = previous?.slug ?? featured.slug;
  // forma: ultime cinque giocate, dalla più vecchia alla più recente
  const form = historyMatches
    .filter((m) => m.involves_own_team && m.own_result)
    .sort((a, b) => (a.match_date ?? "").localeCompare(b.match_date ?? ""))
    .slice(-5);
  const matchRows = stats.seasonTotals.filter((t) => t.basis === "match_data") as TotalsRow[];
  const ownStanding = standings
    .filter((s) => s.competition.kind === "regular_season")
    .flatMap((s) => s.rows.filter((r) => r.is_own_team).map((r) => ({ row: r, comp: s.competition, total: s.rows.length })))
    .at(0);
  const base = `/stagioni/${featured.slug}`;
  const games = sceneGames(matches, standings.find((s) => s.competition.kind === "regular_season")?.shortNames);
  const leaderDefs = ["ppg", "rpg", "apg", "spg", "bpg"].map((k) => defs.find((d) => d.key === k)).filter((d) => d !== undefined);
  const nextGame = games.find((g) => g.id === next?.id);

  return (
    <div className="space-y-10">
      {/* la stagione è un ponte: un'asse per partita, il pallone ci rimbalza sopra */}
      <section className="scena apre">
        <SeasonBridge games={games}>
          <div className="apre-titolo">
            <h1 className="display">
              {featured.played > 0 ? (
                <>
                  {featured.wins} {featured.wins === 1 ? "vinta" : "vinte"}
                  <br />
                  {featured.losses} {featured.losses === 1 ? "persa" : "perse"}
                </>
              ) : (
                <>
                  Stagione
                  <br />
                  {featured.slug}
                </>
              )}
            </h1>
            {ownStanding && (
              <p>
                {ownStanding.row.position}° posto su {ownStanding.total} in {ownStanding.comp.name}
              </p>
            )}
          </div>
        </SeasonBridge>
      </section>

      {/* il giorno della partita: striscia "LIVE" se qualcuno prende le statistiche dal sito */}
      {next?.involves_own_team && (
        <LiveBanner matchId={next.id!} matchDate={next.match_date} ownName="Sgreeners" opponentName={next.opponent_name ?? "Avversari"} />
      )}

      {next?.involves_own_team && nextGame && (
        <Link href={`/partite/${next.id}`} className="prossima pannello press">
          <span className="prossima-quando display">
            {nextGame.day.split(" ")[0]}
            <br />
            {nextGame.day.split(" ").slice(1).join(" ")}
            {next.match_date && (
              <small>
                <Countdown date={next.match_date} />
              </small>
            )}
          </span>
          <span className="prossima-chi">
            <h2 className="display">{nextGame.opponent}</h2>
            <TeamBadge name={next.opponent_name ?? "?"} slug={next.opponent_slug} logo={nextGame.home ? next.away_team_logo : next.home_team_logo} size={64} />
          </span>
          <span className="prossima-dove">
            {nextGame.home ? "In casa" : "In trasferta"}
            {nextGame.time && `, ore ${nextGame.time}`}
            {next.venue_name && <br />}
            {next.venue_name}
          </span>
        </Link>
      )}

      {last && (
        <section>
          <SectionTitle action={<MoreLink href={`/stagioni/${historySlug}/calendario`}>Tutte le partite</MoreLink>}>Ultima giocata</SectionTitle>
          <div className="pannello">
          <MatchRow match={last} />
          <div className="pannello-piede">
            {form.length > 1 && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted">Forma</span>
                <span className="flex gap-1">
                  {form.map((m) => (
                    <ResultBadge key={m.id} result={m.own_result} />
                  ))}
                </span>
              </div>
            )}
            {featured.played > 0 && (
              <p className="text-sm text-muted">
                <strong className="display text-2xl leading-none text-text">{formatNumber(featured.pointsFor / featured.played, 1)}</strong> fatti e{" "}
                <strong className="display text-2xl leading-none text-text">{formatNumber(featured.pointsAgainst / featured.played, 1)}</strong> subiti a partita
              </p>
            )}
          </div>
          </div>
        </section>
      )}

      {leaderDefs.length > 0 && matchRows.length > 0 && (
        <section>
          <SectionTitle action={<MoreLink href={`${base}/statistiche`}>Tutte</MoreLink>}>I migliori</SectionTitle>
          <StatsGate>
            <LeaderList defs={leaderDefs} rows={matchRows} players={stats.players} name="home" />
          </StatsGate>
        </section>
      )}

      {/* solo dove le notifiche funzionano (su iPhone spiega come aggiungere l'app alla Home) */}
      <NotifyToggle />
    </div>
  );
}
