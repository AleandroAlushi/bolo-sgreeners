import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { LoadingBlock } from "@/components/loading";
import { TeamBadge } from "@/components/match";
import { Card, SectionTitle, cx } from "@/components/ui";
import { resolveSeason } from "@/lib/data/params";
import { getLeagueMatchIds, getRoundMatches, type RoundMatch } from "@/lib/data/rounds";
import { getSeasons } from "@/lib/data/seasons";
import { getSeasonStandings } from "@/lib/data/standings";
import { formatDate, formatNumber, formatTime } from "@/lib/domain/format";
import { roundKey, roundLabel } from "@/lib/domain/rounds";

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

function TeamName({ href, own, children, className }: { href: string | null; own: boolean | null; children: ReactNode; className?: string }) {
  const cls = cx(className, own && "text-primary");
  return href ? (
    <Link href={href} className={cx(cls, "hover:text-primary hover:underline")}>
      {children}
    </Link>
  ) : (
    <span className={cls}>{children}</span>
  );
}

async function LeagueMatch({ params }: { params: Promise<{ stagione: string; partita: string }> }) {
  const found = await findMatch(params);
  if (!found) notFound();
  const { season, all, match: m } = found;
  const standings = (await getSeasonStandings(season.id)).find((s) => s.competition.id === m.competition_id);
  const done = played(m);
  const homeWon = done && m.home_score! > m.away_score!;
  const awayWon = done && m.away_score! > m.home_score!;
  const label = roundLabel(m);

  const sides = [
    { id: m.home_team_id, name: m.home_name ?? "?", own: m.home_is_own, logo: m.home_team_logo, href: m.homeHref, score: m.home_score, periods: m.home_periods, won: homeWon },
    { id: m.away_team_id, name: m.away_name ?? "?", own: m.away_is_own, logo: m.away_team_logo, href: m.awayHref, score: m.away_score, periods: m.away_periods, won: awayWon },
  ];
  const periods = Math.max(m.home_periods?.length ?? 0, m.away_periods?.length ?? 0);
  const periodLabel = (i: number) => (i < 4 ? `${i + 1}°` : `S${i - 3}`);

  // le altre partite tra le due squadre nella stagione (andata, ritorno, playoff)
  const pair = new Set([m.home_team_id, m.away_team_id]);
  const h2h = all.filter((r) => r.id !== m.id && pair.has(r.home_team_id) && pair.has(r.away_team_id) && r.home_team_id !== r.away_team_id);
  const rows = sides.map((t) => ({ side: t, row: standings?.rows.find((r) => r.team_id === t.id) })).filter((x) => x.row);

  return (
    <div className="space-y-10">
      <div>
        <Link href={`/stagioni/${season.slug}/giornate#${roundKey(m)}`} className="text-sm text-muted hover:text-text">
          ← {label}
        </Link>
        <header className="glow-panel mt-3 rounded-3xl border border-border p-5 sm:p-7">
          <h1 className="sr-only">
            {sides[0].name} – {sides[1].name}
          </h1>
          <p className="eyebrow text-text/80">
            {m.competition_name} · {label}
          </p>
          <div className="mt-4 space-y-3">
            {sides.map((t, i) => (
              <div key={i} className="flex items-center gap-3 sm:gap-4">
                {t.href ? (
                  <Link href={t.href} aria-label={t.name} className="shrink-0">
                    <TeamBadge name={t.name} own={t.own} logo={t.logo} size={56} />
                  </Link>
                ) : (
                  <TeamBadge name={t.name} own={t.own} logo={t.logo} size={56} />
                )}
                <TeamName
                  href={t.href}
                  own={t.own}
                  className={cx("display min-w-0 flex-1 text-2xl leading-tight sm:text-4xl", done && !t.won && !t.own && "text-text/70")}
                >
                  {t.name}
                </TeamName>
                {done && <span className={cx("display text-4xl tabular-nums sm:text-6xl", t.won ? "text-text" : "text-text/45")}>{t.score}</span>}
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-text/80">
            {[
              m.match_date ? formatDate(m.match_date, "long") : "Data da definire",
              m.start_time ? formatTime(m.start_time) : null,
              m.venue_name,
              done ? (m.result_approved === false ? "risultato da omologare" : "finale") : "da giocare",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </header>
      </div>

      {done && periods > 0 && (
        <section>
          <SectionTitle eyebrow="Quarto per quarto">Parziali</SectionTitle>
          <Card as="div" className="overflow-x-auto p-1">
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="text-xs text-muted">
                  <th className="px-3 py-2 text-left font-semibold">Squadra</th>
                  {Array.from({ length: periods }, (_, i) => (
                    <th key={i} className="px-2 py-2 text-center font-semibold">
                      {periodLabel(i)}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-center font-semibold">Tot</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {sides.map((t, i) => {
                  const other = sides[1 - i];
                  return (
                    <tr key={i}>
                      <td className="max-w-[9rem] truncate px-3 py-2 font-semibold sm:max-w-none">
                        <TeamName href={t.href} own={t.own}>
                          {t.name}
                        </TeamName>
                      </td>
                      {Array.from({ length: periods }, (_, q) => {
                        const v = t.periods?.[q];
                        const o = other.periods?.[q];
                        return (
                          <td key={q} className={cx("px-2 py-2 text-center", v !== undefined && o !== undefined && v > o ? "font-semibold text-text" : "text-text/60")}>
                            {v ?? "–"}
                          </td>
                        );
                      })}
                      <td className={cx("px-3 py-2 text-center font-bold", t.won ? "text-text" : "text-text/60")}>{t.score}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </section>
      )}

      {rows.length > 0 && (
        <section>
          <SectionTitle eyebrow={standings?.competition.name}>In classifica</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {rows.map(({ side, row }) => {
              const content = (
                <>
                  <TeamBadge name={side.name} own={side.own} logo={side.logo} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className={cx("truncate font-semibold", side.own && "text-primary")}>{side.name}</p>
                    <p className="text-xs text-muted tabular-nums">
                      {row!.wins}-{row!.losses} · {formatNumber(row!.points)} punti
                      {row!.played > 0 && (
                        <>
                          {" "}
                          · {formatNumber(row!.points_for / row!.played, 1)} fatti, {formatNumber(row!.points_against / row!.played, 1)} subiti a partita
                        </>
                      )}
                    </p>
                  </div>
                  <span className="display text-3xl leading-none text-primary">{row!.position}°</span>
                </>
              );
              return side.href ? (
                <Link key={side.name} href={side.href} className="card press flex items-center gap-3 p-3 hover:bg-surface-2">
                  {content}
                </Link>
              ) : (
                <div key={side.name} className="card flex items-center gap-3 p-3">
                  {content}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {h2h.length > 0 && (
        <section>
          <SectionTitle eyebrow="In questa stagione">Gli altri scontri diretti</SectionTitle>
          <ul className="card divide-y divide-border/60 p-1">
            {h2h.map((r) => {
              const row = (
                <>
                  <span className="w-16 shrink-0 text-[0.875rem] leading-tight text-muted">
                    {r.match_date ? formatDate(r.match_date, "day-month") : "–"}
                    <span className="block truncate">{roundLabel(r).replace(" giornata", "")}</span>
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    <span className={cx(r.home_is_own && "text-primary", "font-semibold")}>{r.home_name}</span>
                    <span className="text-muted"> – </span>
                    <span className={cx(r.away_is_own && "text-primary", "font-semibold")}>{r.away_name}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{played(r) ? `${r.home_score}-${r.away_score}` : <span className="text-xs font-normal text-muted">da giocare</span>}</span>
                </>
              );
              return (
                <li key={r.id}>
                  {r.href ? (
                    <Link href={r.href} className="flex items-center gap-3 px-3 py-2.5 hover:bg-surface-2">
                      {row}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 px-3 py-2.5">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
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
