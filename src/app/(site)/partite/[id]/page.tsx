import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminGraphicsLinks } from "@/components/admin-graphics";
import { LiveMatch } from "@/components/live/live-match";
import { MatchActions } from "@/components/match-actions";
import { mapLinks } from "@/lib/domain/ics";
import { LoadingBlock } from "@/components/loading";
import { MatchDuel, MatchHistory, hasDuel } from "@/components/match-preview";
import { MatchTabs, type MatchTab } from "@/components/match-tabs";
import { PeriodScores, ScoreLine, matchSubtitle, statusLabel } from "@/components/match";
import { Court } from "@/components/scene/court";
import { Room } from "@/components/scene/room";
import { Icona } from "@/components/scene/icona";
import { jerseyName } from "@/components/scene/jersey";
import { Scoreboard } from "@/components/scene/scoreboard";
import { BoxScore, TeamComparison } from "@/components/stats";
import { Notice } from "@/components/ui";
import { getMatchDetail, getMatchFlow, getSeasonMatches, type MatchView, type PlayerGameLine } from "@/lib/data/matches";
import { ScoreFlowChart } from "@/components/score-flow";
import { getSeasonRoster, type RosterEntry } from "@/lib/data/players";
import { getFeaturedSeason, getSeasons } from "@/lib/data/seasons";
import { getSeasonStandings, teamShortNames } from "@/lib/data/standings";
import { getTeamSeason } from "@/lib/data/teams";
import type { CourtLineup, CourtPlayer } from "@/lib/domain/lineups";
import { publicMediaUrl, videoPosterUrl } from "@/lib/media";
import { formatDate, formatTime } from "@/lib/domain/format";

// in build solo le partite della stagione in evidenza: le altre si generano alla prima visita
// e restano in cache (meno query su Supabase durante il deploy)
export async function generateStaticParams() {
  const { featured } = await getFeaturedSeason();
  const ids = featured ? (await getSeasonMatches(featured.id)).map((m) => m.id) : [];
  return ids.length ? ids.map((id) => ({ id })) : [{ id: "nessuna" }];
}

export async function generateMetadata({ params }: PageProps<"/partite/[id]">): Promise<Metadata> {
  const { id } = await params;
  const detail = await getMatchDetail(id);
  if (!detail) return { title: "Partita non trovata" };
  const m = detail.match;
  const score = m.home_score !== null ? ` ${m.home_score}-${m.away_score}` : "";
  const title = `${m.home_team_name}${score} ${m.away_team_name}`.replace(`${m.home_team_name} ${m.away_team_name}`, `${m.home_team_name} vs ${m.away_team_name}`);
  const description = `${matchSubtitle(m)} · ${formatDate(m.match_date, "long")}${m.venue_name ? ` · ${m.venue_name}` : ""}`;
  return { title, description, openGraph: { title: `${title} · Bolo Sgreeners`, description } };
}

/** Quello che serve prima di giocare: la stagione delle due squadre e i precedenti, dal più recente. */
async function matchPreview(m: MatchView) {
  const ownSlug = m.home_is_own ? m.home_team_slug : m.away_team_slug;
  if (!m.season_id || !ownSlug || !m.opponent_slug || !m.opponent_id) return null;
  const [own, opponent, standings, seasons] = await Promise.all([getTeamSeason(m.season_id, ownSlug), getTeamSeason(m.season_id, m.opponent_slug), getSeasonStandings(m.season_id), getSeasons()]);
  const all = (await Promise.all(seasons.map((s) => getSeasonMatches(s.id)))).flat();
  const table = standings.find((s) => s.competition.id === m.competition_id) ?? null;
  const side = (t: typeof own, name: string | null) => ({ id: t?.team.id ?? name ?? "", name: (t && table?.shortNames[t.team.id]) ?? name ?? "Avversari", games: t?.games ?? [] });
  return {
    own: side(own, "Sgreeners"),
    opponent: side(opponent, m.opponent_name),
    standings: table,
    previous: all.filter((x) => x.opponent_id === m.opponent_id && x.own_result && x.id !== m.id).sort((a, b) => (b.match_date ?? "").localeCompare(a.match_date ?? "")),
  };
}

/** Il campo della partita: i cinque migliori per ognuna delle cinque statistiche principali. */
function matchLineups(lines: PlayerGameLine[], roster: RosterEntry[]): CourtLineup[] {
  const played = lines.filter((l) => l.participation === "played" && l.player_id && l.player_slug);
  const player = (l: PlayerGameLine, value: string, score: number | null): CourtPlayer => {
    const r = roster.find((x) => x.player_id === l.player_id);
    const n = (v: number | null, one: string, many: string) => (v ? `${v} ${v === 1 ? one : many}` : null);
    return {
      slug: l.player_slug!,
      name: r?.nickname ?? l.player_name?.split(" ").at(-1) ?? "",
      role: r?.role ?? null,
      value,
      score,
      detail: [`${l.points ?? 0} punti`, n(l.reb, "rimbalzo", "rimbalzi"), n(l.ast, "assist", "assist"), n(l.stl, "recupero", "recuperi"), l.minutes !== null && `${Math.round(l.minutes)} minuti`].filter(Boolean).join(", "),
      photo: videoPosterUrl(r?.season_video_path) ?? publicMediaUrl(r?.season_photo_path ?? r?.photo_path),
    };
  };
  const out: CourtLineup[] = [];
  for (const [key, label, what] of [
    ["points", "Punti", "punti"],
    ["reb", "Rimbalzi", "rimbalzi"],
    ["ast", "Assist", "assist"],
    ["stl", "Recuperi", "recuperi"],
    ["blk", "Stoppate", "stoppate"],
  ] as const) {
    const top = [...played].filter((l) => (l[key] ?? 0) > 0).sort((a, b) => b[key]! - a[key]! || (b.minutes ?? 0) - (a.minutes ?? 0)).slice(0, 5);
    if (top.length > 1) out.push({ id: key, label, caption: `I migliori per ${what} in questa partita.`, players: top.map((l) => player(l, String(l[key]), l[key]!)) });
  }
  return out;
}

async function MatchContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getMatchDetail(id);
  if (!detail) notFound();
  const { match: m, periods, playerLines, teamStats, mvpPlayerId } = detail;
  const [flow, roster] = m.involves_own_team
    ? await Promise.all([getMatchFlow(id), m.season_id ? getSeasonRoster(m.season_id) : []])
    : [null, []];
  // chi può rimettere su il banner, se qualcuno lo butta giù
  const helpers = roster.filter((p) => p.jersey_number && p.last_name && p.is_active !== false).map((p) => ({ nick: p.nickname ?? p.last_name!, name: jerseyName(p.player_slug ?? "", p.last_name!), number: p.jersey_number! }));
  const played = m.status === "played" || m.status === "forfeit";
  const preview = !played && m.involves_own_team ? await matchPreview(m) : null;
  const ownTeamId = m.home_is_own ? m.home_team_id : m.away_is_own ? m.away_team_id : null;
  const ownLines = playerLines.filter((l) => l.team_id === ownTeamId);
  const lineups = matchLineups(ownLines, roster);
  const mvp = mvpPlayerId ? (ownLines.find((l) => l.player_id === mvpPlayerId) ?? null) : null;
  const ownStats = teamStats.find((t) => t.team_id === ownTeamId) ?? null;
  const oppStats = teamStats.find((t) => t.team_id !== ownTeamId) ?? null;
  const names = m.season_id ? teamShortNames(await getSeasonStandings(m.season_id)) : {};
  const nameOf = (id: string | null, own: boolean | null, full: string | null) => (own ? full! : (names[id ?? ""] ?? full!));
  const sides = [
    { name: nameOf(m.home_team_id, m.home_is_own, m.home_team_name), slug: m.home_team_slug, own: m.home_is_own, logo: m.home_team_logo, score: m.home_score },
    { name: nameOf(m.away_team_id, m.away_is_own, m.away_team_name), slug: m.away_team_slug, own: m.away_is_own, logo: m.away_team_logo, score: m.away_score },
  ];

  const [left, right] = sides.map((s) => ({ name: s.name, own: Boolean(s.own), score: played ? s.score : null, logo: s.own ? "/brand/logo.png" : publicMediaUrl(s.logo) }));
  const ownFull = (m.home_is_own ? m.home_team_name : m.away_team_name) ?? "Sgreeners";
  const showFlow = flow && ownLines.length > 0 ? flow : null;

  // ---- prima scheda: il risultato e quello che serve sapere
  const main = (
    <>
      <Scoreboard
        helpers={helpers}
        left={left}
        right={right}
        flow={showFlow}
        date={m.match_date}
        note={[matchSubtitle(m), m.status === "scheduled" ? null : statusLabel(m.status), (m.periods_recorded ?? 0) > 4 ? "dopo i supplementari" : null].filter(Boolean).join("  –  ")}
      />
      {/* il giorno della partita: diretta presa dal sito a bordo campo (sparisce quando c'è il box score) */}
      {m.involves_own_team && ownLines.length === 0 && (
        <LiveMatch matchId={m.id!} matchDate={m.match_date} ownName={ownFull} opponentName={m.opponent_name ?? "Avversari"} ownIsHome={Boolean(m.home_is_own)} />
      )}
      {mvp && (
        <Link href={`/giocatori/${mvp.player_slug}`} className="migliore pannello press">
          <Icona name="coppa" size={84} />
          <span>
            MVP della partita
            <b className="display">{mvp.player_name}</b>
            {[mvp.points !== null && `${mvp.points} punti`, mvp.reb !== null && `${mvp.reb} rimbalzi`, mvp.ast !== null && `${mvp.ast} assist`].filter(Boolean).join(", ")}
          </span>
        </Link>
      )}
      <section className="pannello luogo">
        <Icona name="cronometro" size={42} />
        <p>
          <b className="display">{formatDate(m.match_date, "long")}</b>
          {m.start_time && `Ore ${formatTime(m.start_time)}`}
          {m.verification === "to_verify" && <span className="text-warning"> · avversario da verificare</span>}
        </p>
        {m.venue_name && (
          <>
            <Icona name="segnaposto" size={42} />
            <p>
              <b>{m.venue_name}</b>
              {m.venue_address}
            </p>
          </>
        )}
        <MatchActions
          directions={mapLinks(m.venue_name, m.venue_address)}
          share={
            !played && m.involves_own_team
              ? {
                  title: `${m.home_team_name ?? "?"} - ${m.away_team_name ?? "?"}`,
                  when: m.match_date ? `${formatDate(m.match_date, "long")}${m.start_time ? `, ore ${formatTime(m.start_time)}` : ""}` : null,
                  where: [m.venue_name, m.venue_address].filter(Boolean).join(", ") || null,
                  map: mapLinks(m.venue_name, m.venue_address)?.google ?? null,
                  path: `/partite/${m.id}`,
                }
              : null
          }
        />
      </section>
      {m.notes && <Notice>{m.notes}</Notice>}
      {played && ownLines.length === 0 && m.involves_own_team && (
        <Notice>Per questa partita è disponibile solo il risultato: il box score non è in archivio.</Notice>
      )}
      {m.involves_own_team && (
        <Suspense fallback={null}>
          <AdminGraphicsLinks
            date={m.match_date}
            links={[
              ...(played
                ? [
                    { href: `/grafiche/partita/${m.id}`, label: "Finale", file: "finale" },
                    ...(playerLines.some((l) => l.is_own_team && l.participation === "played")
                      ? [
                          { href: `/grafiche/mvp/${m.id}`, label: "MVP", file: "mvp" },
                          { href: `/grafiche/tabellino/${m.id}`, label: "Box score", file: "box-score" },
                          { href: `/grafiche/leader/${m.id}`, label: "Leader", file: "leader" },
                        ]
                      : []),
                  ]
                : [
                    { href: `/grafiche/presentazione/${m.id}`, label: "Presentazione (post)", file: "presentazione-post" },
                    { href: `/grafiche/presentazione/${m.id}?formato=storia`, label: "Presentazione (storia)", file: "presentazione-storia" },
                    { href: `/grafiche/tifosi/${m.id}`, label: "Chiamata ai tifosi", file: "tifosi" },
                  ]),
            ]}
          />
        </Suspense>
      )}
    </>
  );

  // ---- le altre schede: solo quelle che hanno qualcosa da mostrare
  const tabs: (MatchTab | null)[] = [
    { id: "partita", label: "Partita", body: main },
    periods.length > 0 || showFlow
      ? {
          id: "andamento",
          label: "Andamento",
          body: (
            <>
              {periods.length > 0 && (
                <div className="parziali pannello">
                  <PeriodScores match={{ ...m, home_team_name: sides[0].name, away_team_name: sides[1].name }} periods={periods} />
                </div>
              )}
              {/* andamento dalla diretta del sito, una volta salvato il box score (prima lo mostra la diretta) */}
              {showFlow && (
                <div className="pannello">
                  <ScoreFlowChart flow={showFlow} ownName={ownFull} opponentName={m.opponent_name ?? "Avversari"} />
                </div>
              )}
            </>
          ),
        }
      : null,
    lineups.length > 0
      ? {
          id: "top-5",
          label: "Top 5",
          body: (
            // il campo ha la sua finestra sul palazzetto
            <div className="finestra">
              <Room />
              <Court lineups={lineups} />
            </div>
          ),
        }
      : null,
    ownLines.length > 0
      ? {
          id: "box-score",
          label: "Box score",
          body: (
            <div className="pannello">
              <BoxScore lines={ownLines} teamTotals={ownStats} />
            </div>
          ),
        }
      : null,
    ownStats && oppStats
      ? {
          id: "confronto",
          label: "Confronto",
          body: (
            <div className="pannello">
              <TeamComparison own={ownStats} opponent={oppStats} ownName="Sgreeners" opponentName={m.opponent_name ?? "Avversari"} />
            </div>
          ),
        }
      : null,
    preview && hasDuel(preview) ? { id: "confronto", label: "Confronto", body: <MatchDuel {...preview} /> } : null,
    preview && preview.previous.length > 0 ? { id: "precedenti", label: "Precedenti", body: <MatchHistory {...preview} /> } : null,
  ];

  return (
    <div className="partita-pagina">
      <div className="insegna">
        <Link href={`/stagioni/${m.season_slug}/calendario`} data-verso="indietro" className="insegna-torna">
          ← Calendario
        </Link>
        <h1 className="sr-only">
          {sides[0].name} – {sides[1].name}
          {played ? `, ${m.home_score}-${m.away_score}` : ""}
        </h1>
      </div>
      <MatchTabs tabs={tabs.filter((t) => t !== null)} score={<ScoreLine left={left} right={right} date={m.match_date} />} />
    </div>
  );
}

export default function MatchPage(props: PageProps<"/partite/[id]">) {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <MatchContent params={props.params} />
    </Suspense>
  );
}
