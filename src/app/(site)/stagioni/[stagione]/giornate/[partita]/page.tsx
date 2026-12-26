import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/loading";
import { PeriodScores, RowScore, TeamBadge } from "@/components/match";
import { MatchDuel, hasDuel } from "@/components/match-preview";
import { Icona } from "@/components/scene/icona";
import { jerseyName } from "@/components/scene/jersey";
import { Scoreboard } from "@/components/scene/scoreboard";
import { SectionTitle } from "@/components/ui";
import { resolveSeason } from "@/lib/data/params";
import { getLeagueMatchIds, getRoundMatches, type RoundMatch } from "@/lib/data/rounds";
import { getSeasonRoster } from "@/lib/data/players";
import { getSeasons } from "@/lib/data/seasons";
import { getSeasonStandings } from "@/lib/data/standings";
import { getTeamSeason } from "@/lib/data/teams";
import { formatDate, formatTime } from "@/lib/domain/format";
import { roundKey, roundLabel } from "@/lib/domain/rounds";
import { publicMediaUrl } from "@/lib/media";

// in build le gare del girone di ogni stagione; una gara nuova si genera alla prima visita
export async function generateStaticParams({ params }: { params: { stagione: string } }) {
  const season = (await getSeasons()).find((s) => s.slug === params.stagione);
  const ids = season ? await getLeagueMatchIds(season.id) : [];
  return ids.length ? ids.map((id) => ({ partita: String(id) })) : [{ partita: "0" }];
}

async function findMatch(params: Promise<{ stagione: string; partita: string }>) {
  const { partita } = await params;
  const season = await resolveSeason(params);
  const all = await getRoundMatches(season.id, season.slug);
  const match = all.find((r) => String(r.csi_match_id) === partita);
  return match ? { season, all, match } : null;
}

export async function generateMetadata({ params }: PageProps<"/stagioni/[stagione]/giornate/[partita]">): Promise<Metadata> {
  const { stagione, partita } = await params;
  const season = (await getSeasons()).find((s) => s.slug === stagione);
  const m = season ? (await getRoundMatches(season.id, season.slug)).find((r) => String(r.csi_match_id) === partita) : null;
  if (!m) return { title: "Partita non trovata" };
  return { title: `${m.home_name} – ${m.away_name}`, description: `${roundLabel(m)} ${stagione}: ${m.home_name} contro ${m.away_name}.` };
}

const played = (m: RoundMatch) => m.home_score !== null && m.away_score !== null;

async function LeagueMatch({ params }: { params: Promise<{ stagione: string; partita: string }> }) {
  const found = await findMatch(params);
  if (!found) notFound();
  const { season, all, match: m } = found;
  const standings = (await getSeasonStandings(season.id)).find((s) => s.competition.id === m.competition_id);
  const done = played(m);
  const label = roundLabel(m);
  const helpers = (await getSeasonRoster(season.id)).filter((p) => p.jersey_number && p.last_name && p.is_active !== false).map((p) => ({ nick: p.nickname ?? p.last_name!, name: jerseyName(p.player_slug ?? "", p.last_name!), number: p.jersey_number! }));
  const names = standings?.shortNames ?? {};
  const [home, away] = await Promise.all([m.home_team_id, m.away_team_id].map(async (id) => (id && standings?.slugs[id] ? getTeamSeason(season.id, standings.slugs[id]) : null)));

  const sides = [
    { id: m.home_team_id, name: names[m.home_team_id ?? ""] ?? m.home_name ?? "?", own: Boolean(m.home_is_own), logo: m.home_team_logo, href: m.homeHref, score: m.home_score, periods: m.home_periods, games: home?.games ?? [] },
    { id: m.away_team_id, name: names[m.away_team_id ?? ""] ?? m.away_name ?? "?", own: Boolean(m.away_is_own), logo: m.away_team_logo, href: m.awayHref, score: m.away_score, periods: m.away_periods, games: away?.games ?? [] },
  ];
  const periods = sides.flatMap((t) => (t.periods ?? []).map((points, i) => ({ team_id: t.id!, period: i + 1, points })));
  const banner = (t: (typeof sides)[number]) => ({ name: t.name, own: t.own, score: done ? t.score : null, logo: t.own ? "/brand/logo.png" : publicMediaUrl(t.logo) });

  // le altre partite tra le due squadre nella stagione (andata, ritorno, playoff)
  const pair = new Set([m.home_team_id, m.away_team_id]);
  const h2h = all.filter((r) => r.id !== m.id && pair.has(r.home_team_id) && pair.has(r.away_team_id) && r.home_team_id !== r.away_team_id);

  const duel = { own: { ...sides[0], id: sides[0].id ?? "" }, opponent: { ...sides[1], id: sides[1].id ?? "" }, standings: standings ?? null, previous: [] };
  return (
    <div className="space-y-10">
      <div className="space-y-8">
        <div className="insegna-sopra">
          <Link href={`/stagioni/${season.slug}/giornate#${roundKey(m)}`} data-verso="indietro" className="insegna-torna">
            ← {label}
          </Link>
          <h1 className="sr-only">
            {sides[0].name} – {sides[1].name}
            {done ? `, ${m.home_score}-${m.away_score}` : ""}
          </h1>
        </div>
        <Scoreboard helpers={helpers} left={banner(sides[0])} right={banner(sides[1])} flow={null} date={m.match_date} note={[m.competition_name, done ? "Finale" : null].filter(Boolean).join("  –  ")} />
        <section className="pannello luogo">
          <Icona name="cronometro" size={42} />
          <p>
            <b className="display">{m.match_date ? formatDate(m.match_date, "long") : "Data da definire"}</b>
            {[m.start_time && `Ore ${formatTime(m.start_time)}`, done && m.result_approved === false && "risultato da omologare"].filter(Boolean).join(", ")}
          </p>
          {m.venue_name && (
            <>
              <Icona name="segnaposto" size={42} />
              <p>
                <b>{m.venue_name}</b>
              </p>
            </>
          )}
        </section>
      </div>

      {done && periods.length > 0 && (
        <section>
          <SectionTitle>Parziali</SectionTitle>
          <div className="parziali pannello">
            <PeriodScores
              match={{ home_team_id: sides[0].id, away_team_id: sides[1].id, home_team_name: sides[0].name, away_team_name: sides[1].name, home_is_own: sides[0].own, away_is_own: sides[1].own, home_score: m.home_score, away_score: m.away_score }}
              periods={periods}
            />
          </div>
        </section>
      )}

      {hasDuel(duel) && (
        <section>
          <SectionTitle>A confronto</SectionTitle>
          <MatchDuel {...duel} />
        </section>
      )}

      <div className="vai-squadre">
        {sides.map((t) =>
          t.href ? (
            <Link key={t.name} href={t.href} className="tasto-piccolo">
              <TeamBadge name={t.name} own={t.own} logo={t.logo} size={30} />
              {t.name}
            </Link>
          ) : null,
        )}
      </div>

      {h2h.length > 0 && (
        <section>
          <SectionTitle>Le altre sfide</SectionTitle>
          <div className="pannello">
            {h2h.map((r) => {
              const [day, month] = r.match_date ? formatDate(r.match_date, "day-month").split(" ") : ["—", ""];
              const row = (
                <>
                  <span className="riga-data">
                    <b className="display">{day}</b>
                    {month}
                  </span>
                  <TeamBadge name={r.home_name ?? "?"} own={r.home_is_own} logo={r.home_team_logo} size={40} />
                  <span className="riga-chi">
                    <b>In casa di {names[r.home_team_id ?? ""] ?? r.home_name}</b>
                    {roundLabel(r)}
                  </span>
                  <span className="riga-esito">{played(r) ? <RowScore a={r.home_score} b={r.away_score} /> : "da giocare"}</span>
                </>
              );
              return r.href ? (
                <Link key={r.id} href={r.href} className="riga-partita press">
                  {row}
                </Link>
              ) : (
                <div key={r.id} className="riga-partita">
                  {row}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

export default function LeagueMatchPage(props: PageProps<"/stagioni/[stagione]/giornate/[partita]">) {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <LeagueMatch params={props.params} />
    </Suspense>
  );
}
