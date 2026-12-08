import Link from "next/link";
import type { CompetitionStandings } from "@/lib/data/standings";
import { formatNumber } from "@/lib/domain/format";
import { zoneOf, type PlayoffFormat, type PlayoffZone } from "@/lib/domain/playoff";
import { TeamBadge } from "./match";
import { cx } from "./ui";

/** Colore della fascia playoff (barretta accanto alla posizione e legenda). */
export const ZONE_COLOR: Record<PlayoffZone["key"], string> = {
  super: "bg-primary",
  top: "bg-sky",
  middle: "bg-accent",
  poule: "bg-muted/50",
};

/** Colore della lettera del girone nella classifica generale. */
const GROUP_COLOR: Record<string, string> = { A: "bg-primary", B: "bg-sky", C: "bg-accent", D: "bg-gold" };

export function ZoneLegend({ format }: { format: PlayoffFormat }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
      {format.zones.map((z) => (
        <li key={z.key} className="inline-flex items-center gap-1.5">
          <span className={cx("h-3 w-1 rounded-full", ZONE_COLOR[z.key])} aria-hidden />
          <span>
            {z.from === z.to ? `${z.from}ª` : `${z.from}ª–${z.to}ª`} · {z.label}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function StandingsTable({ data, seasonSlug, format }: { data: CompetitionStandings; seasonSlug?: string; format?: PlayoffFormat | null }) {
  // scheda della squadra: la nostra pagina Squadra per noi, la scheda avversari per le altre
  const hrefOf = (teamId: string, own: boolean) =>
    !seasonSlug ? null : own ? `/stagioni/${seasonSlug}/squadra` : data.slugs[teamId] ? `/stagioni/${seasonSlug}/classifica/${data.slugs[teamId]}` : null;
  const showQuotient = data.rows.some((r) => r.extra && "quoziente_totale" in r.extra);
  // classifica generale: punti a partita e girone di ogni squadra; la fascia playoff segue la posizione nel girone
  const showPerGame = data.rows.some((r) => r.extra && "punti_partita" in r.extra);
  const zonePos = (r: (typeof data.rows)[number]) => Number(r.extra?.posizione_girone ?? r.position);
  return (
    <div className="space-y-3">
      {/* da telefono: colonna del nome stretta e fissa, le statistiche scorrono fino in fondo */}
      <div className="-mx-4 overflow-x-auto overscroll-x-none sm:mx-0">
        <table className="stat-table">
          <thead>
            <tr>
              <th>Squadra</th>
              <th title="Punti in classifica">PT</th>
              {showPerGame && <th title="Punti a partita">PT/G</th>}
              <th title="Partite giocate">G</th>
              <th title="Vittorie">V</th>
              <th title="Sconfitte">S</th>
              <th title="Punti fatti">PF</th>
              <th title="Punti subiti">PS</th>
              <th title="Differenza punti">DIFF</th>
              {showQuotient && <th title="Quoziente totale CSI (punti/partite + PF/PS)">Q.TOT</th>}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.team_id} className={r.is_own_team ? "is-own" : undefined}>
                <td className="w-[9.5rem] min-w-[9.5rem] max-w-[9.5rem] whitespace-normal sm:w-auto sm:min-w-[12rem] sm:max-w-[16rem] sm:whitespace-nowrap">
                  <span className="flex items-center gap-2">
                    {format && (
                      <span
                        className={cx("-ml-1 h-7 w-1 shrink-0 rounded-full", zoneOf(format, zonePos(r)) ? ZONE_COLOR[zoneOf(format, zonePos(r))!.key] : "bg-transparent")}
                        title={zoneOf(format, zonePos(r))?.label}
                        aria-hidden
                      />
                    )}
                    <span className={cx("display w-4 shrink-0 text-center text-base sm:w-5", r.position <= 1 ? "text-primary" : "text-muted")}>{r.position}</span>
                    <span className="relative shrink-0">
                      <TeamBadge name={r.name} own={r.is_own_team} logo={data.logos[r.team_id]} size={26} />
                      {typeof r.extra?.girone === "string" && (
                        <span
                          className={cx(
                            "display absolute -bottom-1 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full text-[0.62rem] leading-none text-primary-ink ring-2 ring-surface",
                            GROUP_COLOR[r.extra.girone] ?? "bg-muted",
                          )}
                          title={`Girone ${r.extra.girone}`}
                        >
                          {r.extra.girone}
                        </span>
                      )}
                    </span>
                    {(() => {
                      const href = hrefOf(r.team_id, r.is_own_team);
                      const cls = cx("line-clamp-2 min-w-0 text-[0.78rem] font-semibold leading-tight sm:line-clamp-none sm:truncate sm:text-sm", r.is_own_team && "text-primary", href && "underline-offset-2 hover:text-primary hover:underline");
                      const label = (
                        <>
                          {/* da telefono il nome stabile della squadra, senza sponsor */}
                          <span className="sm:hidden">{data.shortNames[r.team_id] ?? r.name}</span>
                          <span className="hidden sm:inline">{r.name}</span>
                        </>
                      );
                      return href ? (
                        <Link href={href} className={cls} title={`Scheda di ${r.name}`}>
                          {label}
                        </Link>
                      ) : (
                        <span className={cls} title={r.name}>
                          {label}
                        </span>
                      );
                    })()}
                  </span>
                </td>
                <td className="display text-base tabular-nums text-text">{formatNumber(r.points)}</td>
                {showPerGame && <td className="tabular-nums">{formatNumber(Number(r.extra?.punti_partita ?? NaN), 2)}</td>}
                <td className="tabular-nums">{r.played}</td>
                <td className="tabular-nums">{r.wins}</td>
                <td className="tabular-nums">{r.losses}</td>
                <td className="tabular-nums">{r.points_for}</td>
                <td className="tabular-nums">{r.points_against}</td>
                <td className={cx("tabular-nums", r.point_diff > 0 ? "text-win" : r.point_diff < 0 ? "text-loss" : "")}>
                  {r.point_diff > 0 ? `+${r.point_diff}` : r.point_diff}
                </td>
                {showQuotient && (
                  <td className="tabular-nums">{formatNumber(Number(r.extra?.quoziente_totale ?? NaN), 3)}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {format && <ZoneLegend format={format} />}
    </div>
  );
}
