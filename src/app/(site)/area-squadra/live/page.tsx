import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/loading";
import { Notice, PageHeader, SectionTitle } from "@/components/ui";
import { formatDate, formatTime } from "@/lib/domain/format";
import { deleteLiveGame, startLiveGame } from "@/lib/live/actions";
import { requireStaff } from "@/lib/admin/auth";

export const metadata: Metadata = { title: "Statistiche live", robots: { index: false } };

const ERRORS: Record<string, string> = {
  dati: "Dati non validi: riprova.",
  convocati: "Servono almeno 5 convocati.",
  avvio: "Non è stato possibile avviare la partita: riprova.",
};

async function LiveHome({ searchParams }: { searchParams: Promise<{ errore?: string; partita?: string }> }) {
  // solo admin e "Statistiche": chi non lo è torna al login dell'admin
  const session = await requireStaff();
  const { errore, partita } = await searchParams;
  const { supabase } = session;
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const day = (offset: number) => new Date(now.getTime() + offset * 86400_000).toISOString().slice(0, 10);
  const from = day(-3);
  const to = day(10);
  const [{ data: matches }, { data: games }] = await Promise.all([
    supabase
      .from("v_matches")
      .select("id, season_id, match_date, start_time, opponent_name, own_side, venue_name, competition_name, round_label, has_box_score")
      .eq("involves_own_team", true)
      .gte("match_date", from)
      .lte("match_date", to)
      .order("match_date"),
    supabase.from("live_games").select("id, match_id, status, period, created_at").order("created_at", { ascending: false }).limit(10),
  ]);
  const list = matches ?? [];
  // partita proposta: quella scelta, oppure la prima da oggi in poi
  const selected = list.find((m) => m.id === partita) ?? list.find((m) => (m.match_date ?? "") >= today) ?? list.at(-1);
  const { data: roster } = selected
    ? await supabase
        .from("v_season_roster")
        .select("player_id, first_name, last_name, nickname, jersey_number, is_active")
        .eq("season_id", selected.season_id!)
        .order("jersey_number")
    : { data: [] };
  const open = (games ?? []).filter((g) => g.status !== "saved");
  // convocati proposti: quelli dell'ultima diretta salvata (della stessa stagione), altrimenti gli attivi
  const { data: lastLive } = await supabase
    .from("live_games")
    .select("roster, match_id")
    .eq("status", "saved")
    .neq("match_id", selected?.id ?? "")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const lastIds = new Set(((lastLive?.roster ?? []) as { player_id: string }[]).map((r) => r.player_id));
  const rosterIds = new Set((roster ?? []).map((r) => r.player_id));
  // vale solo se almeno 5 di quei convocati sono nel roster di questa stagione
  const useLast = [...lastIds].filter((id) => rosterIds.has(id)).length >= 5;
  const label = (id: string | null) => {
    const m = list.find((x) => x.id === id);
    return m ? `${m.own_side === "home" ? "vs" : "@"} ${m.opponent_name} · ${formatDate(m.match_date, "day-month")}` : "Partita";
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <PageHeader title="Diretta" icon="cronometro">
        Le statistiche da bordo campo
      </PageHeader>

      {errore && ERRORS[errore] && <Notice tone="warning">{ERRORS[errore]}</Notice>}

      {open.length > 0 && (
        <section className="space-y-3">
          <SectionTitle>In corso</SectionTitle>
          {open.map((g) => (
            <div key={g.id} className="pannello flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-lg font-bold leading-tight">{label(g.match_id)}</p>
                <p className="text-muted">{g.status === "live" ? `In diretta · ${g.period}° periodo` : "Finita, box score da salvare"}</p>
              </div>
              <div className="flex items-center gap-3">
                <Link href={`/area-squadra/live/${g.id}`} className="bottone">
                  Riprendi
                </Link>
                {session.isAdmin && (
                  <form action={deleteLiveGame}>
                    <input type="hidden" name="id" value={g.id} />
                    <button className="min-h-11 px-1 font-semibold text-loss hover:underline">Elimina</button>
                  </form>
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="space-y-3">
        <SectionTitle>Nuova partita</SectionTitle>
        {list.length === 0 ? (
          <Notice>Nessuna partita dei Bolo Sgreeners tra 3 giorni fa e i prossimi 10 giorni.</Notice>
        ) : (
          <>
            <div className="linguette">
              {list.map((m) => (
                <Link
                  key={m.id}
                  href={`/area-squadra/live?partita=${m.id}`}
                  aria-current={m.id === selected?.id ? "page" : undefined}
                >
                  {label(m.id)}
                </Link>
              ))}
            </div>
            {selected && (
              <form action={startLiveGame} className="pannello space-y-5">
                <input type="hidden" name="match_id" value={selected.id!} />
                <div>
                  <p className="display text-4xl leading-none">
                    {selected.own_side === "home" ? "vs" : "@"} {selected.opponent_name}
                  </p>
                  <p className="mt-1 text-muted">
                    {[selected.competition_name, selected.round_label, formatDate(selected.match_date, "long"), selected.start_time ? formatTime(selected.start_time) : null, selected.venue_name]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {selected.has_box_score && (
                    <p className="mt-2 text-secondary">Questa partita ha già un box score: salvando la diretta verrà sostituito.</p>
                  )}
                </div>
                <fieldset>
                  <legend className="mb-1 text-lg font-bold">Convocati</legend>
                  {useLast && <p className="mb-3 text-muted">Già spuntati quelli dell&apos;ultima partita: togli chi manca e aggiungi chi c&apos;è.</p>}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {(roster ?? []).map((r) => (
                      <label key={r.player_id} className="convocato">
                        <input type="checkbox" name="player" value={r.player_id ?? ""} defaultChecked={useLast ? lastIds.has(r.player_id ?? "") : (r.is_active ?? true)} className="sr-only" />
                        <span className="display">{r.jersey_number ?? "–"}</span>
                        <span>{r.nickname || r.first_name}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="flex flex-wrap gap-x-6 gap-y-3">
                  <label className="flex items-center gap-2">
                    Periodi
                    <select name="periods" defaultValue="4" className="min-h-11 rounded-lg border border-border bg-surface-2 px-2">
                      <option value="4">4 quarti</option>
                      <option value="2">2 tempi</option>
                      <option value="1">1 periodo</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-2">
                    Minuti per periodo
                    <input name="period_minutes" type="number" min={1} max={30} defaultValue={10} className="min-h-11 w-16 rounded-lg border border-border bg-surface-2 px-2 text-center" />
                  </label>
                </div>
                <button className="bottone w-full text-lg">Inizia la diretta</button>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export default function LivePage(props: PageProps<"/area-squadra/live">) {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <LiveHome searchParams={props.searchParams} />
    </Suspense>
  );
}
