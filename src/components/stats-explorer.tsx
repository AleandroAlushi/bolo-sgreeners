"use client";

import { useState, type ReactNode } from "react";
import { buildLeaderboard, PER_30_MIN_MINUTES, per30, per30Minutes, type StatDefinition, type TotalsRow } from "@/lib/domain/stats";
import { LeaderList, TotalsTable, type PlayerRef, type TotalsMode } from "./stats";
import { SectionTitle, cx } from "./ui";

const per30Rank = (r: TotalsRow) => {
  const minutes = per30Minutes(r, "points") ?? 0;
  const pts = per30(r, "points") ?? -1;
  return (minutes >= PER_30_MIN_MINUTES ? 1000 : 0) + pts;
};

interface Props {
  defs: StatDefinition[];
  seasonRows: TotalsRow[];
  competitionRows: (TotalsRow & { competition_id: string | null })[];
  competitions: { id: string; name: string }[];
  players: PlayerRef[];
  /** etichetta del filtro senza fase */
  allLabel?: string;
  /** record della stagione o di sempre (terza scheda) */
  records?: ReactNode;
}

/** I leader divisi per argomento; `lead` è la statistica che apre il gruppo. */
const GROUPS = [
  { label: "Punti", categories: ["scoring"], lead: "ppg" },
  { label: "Rimbalzi", categories: ["rebounding"], lead: "rpg" },
  { label: "Assist", categories: ["playmaking"], lead: "apg" },
  { label: "Difesa", categories: ["defense"], lead: "spg" },
  { label: "Al tiro", categories: ["shooting"], lead: "fg3m" },
  { label: "Presenze e minuti", categories: ["presence"], lead: "mpg" },
  { label: "Impatto", categories: ["impact"], lead: "plus_minus" },
];

type View = "leader" | "totali" | "record";

const MODES: { id: TotalsMode; label: string }[] = [
  { id: "totali", label: "Totali e medie" },
  { id: "per30", label: "Per 30 minuti" },
];

/** Scelta tra totali/medie a partita e valori per 30 minuti. */
export function ModeToggle({ mode, onChange }: { mode: TotalsMode; onChange: (m: TotalsMode) => void }) {
  return (
    <div role="group" aria-label="Tipo di statistiche" className="linguette">
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          aria-pressed={mode === m.id}
          onClick={() => onChange(m.id)}
          className={cx("rounded-full px-3 py-1 text-sm font-semibold", mode === m.id ? "bg-secondary text-on-accent" : "text-muted")}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Statistiche della stagione (o di sempre) in tre schede: Leader, Totali e medie, Record.
 * Il filtro per fase vale per le prime due; la scelta "per 30 minuti" sta solo nella tabella.
 */
export function StatsExplorer({ defs, seasonRows, competitionRows, competitions, players, allLabel = "Tutta la stagione", records }: Props) {
  const [view, setView] = useState<View>("leader");
  const [phase, setPhase] = useState<string>("all");
  const [mode, setMode] = useState<TotalsMode>("totali");
  const rows = phase === "all" ? seasonRows : competitionRows.filter((r) => r.competition_id === phase);
  const boards = defs.filter((d) => d.show_in_leaderboards && d.kind !== "per_30");
  const tableRows = [...rows]
    // per 30': prima chi ha giocato abbastanza, poi per punti per 30'
    .sort((a, b) => (mode === "per30" ? per30Rank(b) - per30Rank(a) : Number(b.points ?? 0) - Number(a.points ?? 0)))
    .map((r) => {
      const p = players.find((x) => x.id === r.player_id);
      return p ? { ...r, label: p.display_name, href: `/giocatori/${p.slug}` } : null;
    })
    .filter((r) => r !== null);
  const views: { id: View; label: string }[] = [
    { id: "leader", label: "Leader" },
    { id: "totali", label: "Totali e medie" },
    ...(records ? [{ id: "record" as const, label: "Record" }] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div role="group" aria-label="Sezioni delle statistiche" className="linguette">
          {views.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={view === v.id}
              onClick={() => setView(v.id)}
              className={cx("rounded-xl px-2 py-2.5 text-sm font-bold transition", view === v.id ? "bg-primary text-primary-ink shadow" : "text-muted hover:text-text")}
            >
              {v.label}
            </button>
          ))}
        </div>
        {view !== "record" && competitions.length > 1 && (
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <div className="linguette">
              {[{ id: "all", name: allLabel }, ...competitions].map((c) => (
                <button
                  key={c.id}
                  onClick={() => setPhase(c.id)}
                  aria-pressed={phase === c.id}
                  className={cx("rounded-full px-3 py-1 text-sm font-semibold", phase === c.id ? "bg-secondary text-on-accent" : "text-muted")}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {view === "leader" && (
        <section>
          <div className="capi-gruppi">
            {GROUPS.map((g) => {
              const inGroup = boards.filter((d) => (GROUPS.find((x) => x.categories.includes(d.category)) ?? GROUPS.at(-1)) === g).sort((a, b) => Number(b.key === g.lead) - Number(a.key === g.lead));
              // un gruppo senza nessuno in classifica (es. le percentuali a inizio stagione) non si mostra
              if (!inGroup.some((d) => buildLeaderboard(d, rows, 1).length > 0)) return null;
              return (
                <section key={g.label}>
                  <h2 className="display">{g.label}</h2>
                  <LeaderList defs={inGroup} rows={rows} players={players} busts={1} />
                </section>
              );
            })}
          </div>
        </section>
      )}

      {view === "totali" && (
        <section>
          <SectionTitle eyebrow="Giocatori">{mode === "per30" ? "Per 30 minuti" : "Totali e medie"}</SectionTitle>
          <div className="mb-3">
            <ModeToggle mode={mode} onChange={setMode} />
          </div>
          <TotalsTable rows={tableRows} firstHeader="Giocatore" mode={mode} />
                  </section>
      )}

      {view === "record" && records}
    </div>
  );
}

type TotalsLikeRow = Parameters<typeof TotalsTable>[0]["rows"][number];

/** Tabelle della scheda giocatore (stagione per stagione e per fase) con un'unica scelta totali / per 30'. */
export function PlayerTotals({
  seasonRows,
  careerRow,
  competitionRows,
}: {
  seasonRows: TotalsLikeRow[];
  careerRow: TotalsLikeRow | null;
  competitionRows: TotalsLikeRow[];
}) {
  const [mode, setMode] = useState<TotalsMode>("totali");
  return (
    <>
      {seasonRows.length > 0 && (
        <section>
          <SectionTitle eyebrow="Stagione per stagione">Statistiche</SectionTitle>
          <div className="mb-3">
            <ModeToggle mode={mode} onChange={setMode} />
          </div>
          <TotalsTable rows={seasonRows} firstHeader="Stagione" totalRow={careerRow} mode={mode} />
        </section>
      )}
      {competitionRows.length > 1 && (
        <section>
          <SectionTitle eyebrow="Per fase">Regular season, poule e playoff</SectionTitle>
          <TotalsTable rows={competitionRows} firstHeader="Fase" mode={mode} />
        </section>
      )}
    </>
  );
}
