import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Duel } from "@/components/duel";
import { LoadingBlock } from "@/components/loading";
import { TeamBadge } from "@/components/match";
import { EmptyState, SectionTitle, StatCard } from "@/components/ui";
import { resolveSeason } from "@/lib/data/params";
import { getRoundMatches } from "@/lib/data/rounds";
import { getSeasonStandings, teamShortNames } from "@/lib/data/standings";
import { getSeasonTeamSlugs, getTeamSeason, type TeamGame } from "@/lib/data/teams";
import { getSeasons } from "@/lib/data/seasons";
import { formatDate, formatNumber } from "@/lib/domain/format";

// in build le squadre di ogni stagione; una squadra nuova si genera alla prima visita
export async function generateStaticParams({ params }: { params: { stagione: string } }) {
  const season = (await getSeasons()).find((s) => s.slug === params.stagione);
  const slugs = season ? await getSeasonTeamSlugs(season.id) : [];
  return slugs.length ? slugs.map((squadra) => ({ squadra })) : [{ squadra: "nessuna" }];
}

export async function generateMetadata({ params }: PageProps<"/stagioni/[stagione]/classifica/[squadra]">): Promise<Metadata> {
  const { stagione, squadra } = await params;
  const season = (await getSeasons()).find((s) => s.slug === stagione);
  const data = season ? await getTeamSeason(season.id, squadra) : null;
  if (!data) return { title: "Squadra non trovata" };
  return { title: `${data.team.name} ${stagione}`, description: `Risultati, record e forma di ${data.team.name} nella stagione ${stagione}.` };
}

const played = (g: TeamGame) => g.scoreFor !== null && g.scoreAgainst !== null;
const won = (g: TeamGame) => played(g) && g.scoreFor! > g.scoreAgainst!;
const record = (games: TeamGame[]) => `${games.filter(won).length}-${games.filter((g) => played(g) && !won(g)).length}`;

/** Serie in corso: "3 vittorie di fila" / "2 sconfitte di fila". */
function streak(games: TeamGame[]) {
  const done = games.filter(played);
  const last = done.at(-1);
  if (!last) return null;
  let n = 0;
  for (let i = done.length - 1; i >= 0 && won(done[i]) === won(last); i--) n++;
  return { win: won(last), n };
}

async function Team({ params }: { params: Promise<{ stagione: string; squadra: string }> }) {
  const { squadra } = await params;
  const season = await resolveSeason(params);
  const [data, standings, roundMatches] = await Promise.all([getTeamSeason(season.id, squadra), getSeasonStandings(season.id), getRoundMatches(season.id, season.slug)]);
  const matchHref = new Map(roundMatches.map((r) => [r.id as string, r.href]));
  if (!data) notFound();
  const { team, games } = data;
  const done = games.filter(played);
  const n = done.length;
  const pf = done.reduce((s, g) => s + g.scoreFor!, 0);
  const pa = done.reduce((s, g) => s + g.scoreAgainst!, 0);
  const home = done.filter((g) => g.home);
  const away = done.filter((g) => !g.home);
  const s = streak(games);
  const form = done.slice(-5);
  // posizione nelle classifiche della stagione
  const places = standings.flatMap((c) => {
    const row = c.rows.find((r) => r.team_id === team.id);
    return row ? [{ competition: c.competition.name, position: row.position, points: row.points, total: c.rows.length }] : [];
  });
  // parziali medi per quarto (solo partite con i parziali)
  const withPeriods = done.filter((g) => g.periodsFor?.length && g.periodsAgainst?.length);
  const quarters = [0, 1, 2, 3]
    .map((q) => {
      const gs = withPeriods.filter((g) => g.periodsFor![q] !== undefined && g.periodsAgainst![q] !== undefined);
      return gs.length ? { q, f: gs.reduce((a, g) => a + g.periodsFor![q], 0) / gs.length, a: gs.reduce((a, g) => a + g.periodsAgainst![q], 0) / gs.length } : null;
    })
    .filter((x): x is { q: number; f: number; a: number } => x !== null);
  const names = teamShortNames(standings);
  const short = names[team.id] ?? team.name;
  const nameOf = (g: TeamGame) => (g.opponentIsOwn ? "Bolo Sgreeners" : (names[g.opponentId ?? ""] ?? g.opponentName));

  return (
    <div className="space-y-10">
      <header className="insegna-squadra">
        <Link href={`/stagioni/${season.slug}/classifica`} transitionTypes={["indietro"]} className="insegna-torna">
          ← Classifica
        </Link>
        <TeamBadge name={team.name} slug={team.slug} logo={team.logo_path} own={team.is_own_team} size={92} />
        <div>
          <h1 className="display murale">{short}</h1>
          {places.map((p) => (
            <p key={p.competition}>
              {p.position}° su {p.total} in {p.competition}, {formatNumber(p.points)} punti
            </p>
          ))}
        </div>
      </header>

      {n > 0 ? (
        <section>
          <SectionTitle>I numeri</SectionTitle>
          <div className="cifre-giro pannello">
            <StatCard label="Record" value={record(done)} accent="primary" hint={s ? `${s.n} ${s.win ? (s.n === 1 ? "vittoria" : "vittorie") : s.n === 1 ? "sconfitta" : "sconfitte"} di fila` : undefined} />
            <StatCard label="Punti fatti" value={formatNumber(pf / n, 1)} hint={`${pf} in totale`} />
            <StatCard label="Punti subiti" value={formatNumber(pa / n, 1)} hint={`${pa} in totale`} />
            <StatCard label="Differenza" value={`${pf >= pa ? "+" : ""}${formatNumber((pf - pa) / n, 1)}`} accent="secondary" hint="a partita" />
            <StatCard label="In casa" value={record(home)} hint={home.length ? `${formatNumber(home.reduce((a, g) => a + g.scoreFor!, 0) / home.length, 1)} punti a partita` : undefined} />
            <StatCard label="In trasferta" value={record(away)} hint={away.length ? `${formatNumber(away.reduce((a, g) => a + g.scoreFor!, 0) / away.length, 1)} punti a partita` : undefined} />
          </div>
        </section>
      ) : (
        <EmptyState title="Nessuna partita giocata">Questa squadra non ha ancora risultati in questa stagione.</EmptyState>
      )}

      {form.length > 0 && (
        <section>
          <SectionTitle>{form.length === 5 ? "Ultime cinque" : "Ultime partite"}</SectionTitle>
          <div className="pannello">
            <ol className="cinque">
              {form.map((g) => {
                const label = `${nameOf(g)}, ${won(g) ? "vinta" : "persa"} ${g.scoreFor} a ${g.scoreAgainst}`;
                const body = (
                  <>
                    <TeamBadge name={g.opponentName} own={g.opponentIsOwn} logo={g.opponentLogo} size={44} />
                    <strong className="display tabular-nums">{g.scoreFor}</strong>
                    <span className="display tabular-nums">{g.scoreAgainst}</span>
                  </>
                );
                const href = matchHref.get(g.id);
                return (
                  <li key={g.id} data-esito={won(g) ? "W" : "L"}>
                    {href ? (
                      <Link href={href} className="press" aria-label={label}>
                        {body}
                      </Link>
                    ) : (
                      <div role="img" aria-label={label}>
                        {body}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}

      {quarters.length === 4 && (
        <section>
          <SectionTitle eyebrow="Punti in media">Quarto per quarto</SectionTitle>
          <Duel left={{ name: short }} right={{ name: "Avversari" }} rows={quarters.map((q) => ({ label: `${q.q + 1}° quarto`, a: q.f, b: q.a, digits: 1 }))} />
        </section>
      )}

      <section>
        <SectionTitle>Tutte le partite</SectionTitle>
        <div className="pannello">
          {games.map((g) => {
            const [day, month] = g.date ? formatDate(g.date, "day-month").split(" ") : ["—", ""];
            const row = (
              <>
                <span className="riga-data">
                  <b className="display">{day}</b>
                  {month}
                </span>
                <TeamBadge name={g.opponentName} own={g.opponentIsOwn} logo={g.opponentLogo} size={40} />
                <span className="riga-chi">
                  <b>{nameOf(g)}</b>
                  {g.home ? "in casa" : "in trasferta"}
                </span>
                <span className="riga-esito">
                  {played(g) ? (
                    <>
                      <b className="display tabular-nums">
                        {g.scoreFor}–{g.scoreAgainst}
                      </b>
                      <span>{won(g) ? "vinta" : "persa"}</span>
                    </>
                  ) : (
                    "da giocare"
                  )}
                </span>
              </>
            );
            const attrs = { className: "riga-partita", "data-nostra": "", "data-esito": played(g) ? (won(g) ? "W" : "L") : undefined };
            const href = matchHref.get(g.id);
            return href ? (
              <Link key={g.id} href={href} {...attrs} className="riga-partita press">
                {row}
              </Link>
            ) : (
              <div key={g.id} {...attrs}>
                {row}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function TeamPage(props: PageProps<"/stagioni/[stagione]/classifica/[squadra]">) {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <Team params={props.params} />
    </Suspense>
  );
}
