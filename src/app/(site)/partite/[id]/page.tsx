import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminGraphicsLinks } from "@/components/admin-graphics";
import { LiveMatch } from "@/components/live/live-match";
import { MatchActions } from "@/components/match-actions";
import { mapLinks } from "@/lib/domain/ics";
import { LoadingBlock } from "@/components/loading";
import { PeriodScores, TeamBadge, matchSubtitle, statusLabel } from "@/components/match";
import { Court } from "@/components/scene/court";
import { Countdown } from "@/components/scene/countdown";
import { Room } from "@/components/scene/room";
import { Icona } from "@/components/scene/icona";
import { Scoreboard } from "@/components/scene/scoreboard";
import { BoxScore, TeamComparison } from "@/components/stats";
import { StatsGate } from "@/components/stats-lock";
import { Notice, SectionTitle } from "@/components/ui";
import { getMatchDetail, getMatchFlow, getSeasonMatches, type PlayerGameLine } from "@/lib/data/matches";
import { ScoreFlowChart } from "@/components/score-flow";
import { getSeasonRoster, type RosterEntry } from "@/lib/data/players";
import { getFeaturedSeason } from "@/lib/data/seasons";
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
  const { match: m, periods, playerLines, teamStats, sources, mvpPlayerId } = detail;
  const [flow, roster] = m.involves_own_team
    ? await Promise.all([getMatchFlow(id), m.season_id ? getSeasonRoster(m.season_id) : []])
    : [null, []];
  const played = m.status === "played" || m.status === "forfeit";
  const ownTeamId = m.home_is_own ? m.home_team_id : m.away_is_own ? m.away_team_id : null;
  const ownLines = playerLines.filter((l) => l.team_id === ownTeamId);
  const lineups = matchLineups(ownLines, roster);
  const mvp = mvpPlayerId ? (ownLines.find((l) => l.player_id === mvpPlayerId) ?? null) : null;
  const ownStats = teamStats.find((t) => t.team_id === ownTeamId) ?? null;
  const oppStats = teamStats.find((t) => t.team_id !== ownTeamId) ?? null;
  const sides = [
    { name: m.home_team_name!, slug: m.home_team_slug, own: m.home_is_own, logo: m.home_team_logo, score: m.home_score },
    { name: m.away_team_name!, slug: m.away_team_slug, own: m.away_is_own, logo: m.away_team_logo, score: m.away_score },
  ];
  const sourceLabel = (sid: string | null | undefined) => sources.find((s) => s.id === sid)?.label;

  return (
    <div className="space-y-8">
      <div className="insegna">
        <Link href={`/stagioni/${m.season_slug}/calendario`} transitionTypes={["indietro"]} className="insegna-torna">
          ← Calendario
        </Link>
        <h1 className="sr-only">
          {sides[0].name} – {sides[1].name}
          {played ? `, ${m.home_score}-${m.away_score}` : ""}
        </h1>
      </div>
      <Scoreboard
        left={{ name: sides[0].name, own: Boolean(sides[0].own), score: played ? m.home_score : null, badge: <TeamBadge name={sides[0].name} slug={sides[0].slug} own={sides[0].own} logo={sides[0].logo} size={52} /> }}
        right={{ name: sides[1].name, own: Boolean(sides[1].own), score: played ? m.away_score : null, badge: <TeamBadge name={sides[1].name} slug={sides[1].slug} own={sides[1].own} logo={sides[1].logo} size={52} /> }}
        flow={flow && ownLines.length > 0 ? flow : null}
        middle={m.match_date ? <Countdown date={m.match_date} /> : "da fissare"}
        info={
          <>
            <span>{matchSubtitle(m)}</span>
            <span>
              {statusLabel(m.status)}
              {(m.periods_recorded ?? 0) > 4 && ", dopo i supplementari"}
            </span>
          </>
        }
      />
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

      {/* il giorno della partita: diretta presa dal sito a bordo campo (sparisce quando c'è il box score) */}
      {m.involves_own_team && ownLines.length === 0 && (
        <LiveMatch
          matchId={m.id!}
          matchDate={m.match_date}
          ownName={(m.home_is_own ? m.home_team_name : m.away_team_name) ?? "Sgreeners"}
          opponentName={m.opponent_name ?? "Avversari"}
          ownIsHome={Boolean(m.home_is_own)}
        />
      )}

      {m.notes && <Notice>{m.notes}</Notice>}

      {/* statistiche bloccate dopo la partita finché non si sbloccano per tutti (components/stats-lock.tsx) */}
      {mvp && (
        <StatsGate matchId={m.id!} quiet>
          <Link href={`/giocatori/${mvp.player_slug}`} className="migliore pannello press">
            <Icona name="coppa" size={84} />
            <span>
              MVP della partita
              <b className="display">{mvp.player_name}</b>
              {[mvp.points !== null && `${mvp.points} punti`, mvp.reb !== null && `${mvp.reb} rimbalzi`, mvp.ast !== null && `${mvp.ast} assist`].filter(Boolean).join(", ")}
            </span>
          </Link>
        </StatsGate>
      )}

      {periods.length > 0 && (
        <section>
          <SectionTitle>Parziali</SectionTitle>
          <div className="parziali pannello">
            <PeriodScores match={m} periods={periods} />
          </div>
        </section>
      )}

      {/* andamento dalla diretta del sito, una volta salvato il box score (prima lo mostra la diretta) */}
      {flow && ownLines.length > 0 && (
        <section>
          <SectionTitle>Andamento</SectionTitle>
          <div className="pannello">
            <ScoreFlowChart flow={flow} ownName={(m.home_is_own ? m.home_team_name : m.away_team_name) ?? "Sgreeners"} opponentName={m.opponent_name ?? "Avversari"} />
          </div>
        </section>
      )}

      {ownLines.length > 0 && (
        <StatsGate matchId={m.id!}>
          <div className="space-y-12">
          {lineups.length > 0 && (
            <section>
              <SectionTitle>I top 5</SectionTitle>
              {/* a metà pagina la stanza non si vede più: il campo ha la sua finestra sul palazzetto */}
              <div className="finestra">
                <Room />
                <Court lineups={lineups} />
              </div>
            </section>
          )}
          <section>
            <SectionTitle eyebrow="Bolo Sgreeners">Box score</SectionTitle>
            <div className="pannello">
              <BoxScore lines={ownLines} teamTotals={ownStats} />
            </div>
          </section>
          </div>
        </StatsGate>
      )}

      {ownStats && oppStats && (
        <StatsGate matchId={m.id!} quiet>
          <section>
            <SectionTitle>Statistiche di squadra</SectionTitle>
              <div className="pannello">
                <TeamComparison own={ownStats} opponent={oppStats} ownName="Sgreeners" opponentName={m.opponent_name ?? "Avversari"} />
              </div>
          </section>
        </StatsGate>
      )}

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

      <footer className="border-t border-border pt-4 text-xs text-muted">
        <p className="font-semibold">Fonti</p>
        <ul className="mt-1 space-y-0.5">
          {sourceLabel(m.result_source_id) && <li>Risultato: {sourceLabel(m.result_source_id)}</li>}
          {sourceLabel(m.schedule_source_id) && <li>Calendario: {sourceLabel(m.schedule_source_id)}</li>}
          {ownLines[0] && sourceLabel(ownLines[0].source_id) && <li>Statistiche: {sourceLabel(ownLines[0].source_id)}</li>}
          {periods[0] && sourceLabel(periods[0].source_id) && <li>Parziali: {sourceLabel(periods[0].source_id)}</li>}
        </ul>
      </footer>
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
