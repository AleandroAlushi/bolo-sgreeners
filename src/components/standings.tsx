import Link from "next/link";
import type { CompetitionStandings } from "@/lib/data/standings";
import { formatNumber } from "@/lib/domain/format";
import { zoneOf, type PlayoffFormat, type PlayoffZone } from "@/lib/domain/playoff";
import { TeamBadge } from "./match";
import { SortableTable, type SortColumn, type SortRow } from "./sortable-table";
import { cx } from "./ui";

/** Colore della fascia playoff (barretta accanto alla posizione e legenda). */
export const ZONE_COLOR: Record<PlayoffZone["key"], string> = {
  // colori fissi: sono categorie, non cambiano con il colore scelto per il sito
  super: "bg-[var(--campo-verde)]",
  top: "bg-[var(--campo-azzurro)]",
  middle: "bg-[var(--campo-arancio)]",
  poule: "bg-muted/50",
};

/** Colore della lettera del girone nella classifica generale. */
const GROUP_COLOR: Record<string, string> = { A: "bg-[var(--campo-verde)]", B: "bg-[var(--campo-azzurro)]", C: "bg-[var(--campo-arancio)]", D: "bg-gold" };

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
  const columns: SortColumn[] = [
    { key: "pt", label: "PT", title: "Punti in classifica", better: "high", className: "display text-base text-text" },
    ...(showPerGame ? [{ key: "ptg", label: "PT/G", title: "Punti a partita", better: "high" as const }] : []),
    { key: "g", label: "G", title: "Partite giocate", better: "high" },
    { key: "v", label: "V", title: "Vittorie", better: "high" },
    { key: "s", label: "S", title: "Sconfitte", better: "low" },
    { key: "pf", label: "PF", title: "Punti fatti", better: "high" },
    { key: "ps", label: "PS", title: "Punti subiti", better: "low" },
    { key: "diff", label: "DIFF", title: "Differenza punti", better: "high" },
    ...(showQuotient ? [{ key: "qtot", label: "Q.TOT", title: "Quoziente totale", better: "high" as const }] : []),
  ];
  const rows: SortRow[] = data.rows.map((r) => {
    const ptg = Number(r.extra?.punti_partita ?? NaN);
    const qtot = Number(r.extra?.quoziente_totale ?? NaN);
    const href = hrefOf(r.team_id, r.is_own_team);
    const cls = cx(
      "line-clamp-2 min-w-0 text-[0.8125rem] font-semibold leading-tight sm:line-clamp-none sm:truncate sm:text-sm",
      r.is_own_team && "text-primary",
      href && "underline-offset-2 hover:text-primary hover:underline",
    );
    const label = (
      <>
        {/* il nome stabile della squadra, senza sponsor, come nel resto del sito */}
        {data.shortNames[r.team_id] ?? r.name}
      </>
    );
    const zone = format ? zoneOf(format, zonePos(r)) : null;
    const cell = (key: string, text: string, value: number | null, className?: string) => ({ key, text, value, className });
    const cells = [
      cell("pt", formatNumber(r.points), r.points),
      ...(showPerGame ? [cell("ptg", formatNumber(ptg, 2), Number.isFinite(ptg) ? ptg : null)] : []),
      cell("g", String(r.played), r.played),
      cell("v", String(r.wins), r.wins),
      cell("s", String(r.losses), r.losses),
      cell("pf", String(r.points_for), r.points_for),
      cell("ps", String(r.points_against), r.points_against),
      cell("diff", r.point_diff > 0 ? `+${r.point_diff}` : String(r.point_diff), r.point_diff, r.point_diff > 0 ? "text-win" : r.point_diff < 0 ? "text-loss" : undefined),
      ...(showQuotient ? [cell("qtot", formatNumber(qtot, 3), Number.isFinite(qtot) ? qtot : null)] : []),
    ];
    return {
      key: r.team_id,
      className: r.is_own_team ? "is-own" : undefined,
      cells: cells.map((c) => c.text),
      values: cells.map((c) => c.value),
      cellClasses: cells.map((c) => c.className),
      sign: (
        <span className="flex items-center gap-2">
          {format && (
            <span className={cx("-ml-1 h-7 w-1 shrink-0 rounded-full", zone ? ZONE_COLOR[zone.key] : "bg-transparent")} title={zone?.label} aria-hidden />
          )}
          {/* la posizione resta quella in classifica anche quando si ordina per un'altra colonna */}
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
        </span>
      ),
      head: href ? (
            <Link href={href} className={cls} title={`Scheda di ${r.name}`}>
              {label}
            </Link>
          ) : (
            <span className={cls} title={r.name}>
              {label}
            </span>
          ),
    };
  });
  return (
    <div className="space-y-3">
      {/* da telefono: colonna del nome stretta e fissa, le statistiche scorrono fino in fondo */}
      <SortableTable
        columns={columns}
        rows={rows}
        firstHeader="Squadra"
        signed
        className={format ? "classifica-tabella classifica-fasce" : "classifica-tabella"}
        headClassName="w-[11rem] min-w-[11rem] max-w-[11rem] whitespace-normal sm:w-auto sm:min-w-[12rem] sm:max-w-[16rem] sm:whitespace-nowrap"
      />
      {format && <ZoneLegend format={format} />}
    </div>
  );
}
