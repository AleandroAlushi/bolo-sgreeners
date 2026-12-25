import Link from "next/link";
import { AdminSearch } from "@/components/admin/admin-search";
import { MenuArt } from "@/components/scene/menu-art";
import { Notice, PageHeader, SectionTitle } from "@/components/ui";
import { refreshPublicSite } from "@/lib/admin/actions";
import { requireStaff } from "@/lib/admin/auth";
import { formatDate, formatTime } from "@/lib/domain/format";
import { romeNow } from "@/lib/push";

/**
 * "Oggi": la pagina d'ingresso dell'area admin (e dell'app Sgreeners Admin), pensata per il giorno
 * della partita: la prossima partita con il pulsante per le statistiche live, la diretta aperta da
 * riprendere, l'ultima partita con le grafiche.
 */
export default async function AdminToday({ searchParams }: PageProps<"/admin">) {
  // anche chi ha il ruolo Statistiche: per lui niente modifiche e strumenti dell'admin
  const { supabase, isAdmin } = await requireStaff();
  const refreshed = (await searchParams).aggiornato === "1";
  const today = romeNow().date;
  const cols = "id, match_date, start_time, opponent_name, own_side, venue_name, venue_city, competition_name, round_label, status, own_score, opponent_score";
  const [next, last, live, newFeedback] = await Promise.all([
    supabase.from("v_matches").select(cols).eq("involves_own_team", true).gte("match_date", today).eq("status", "scheduled").order("match_date").order("start_time").limit(3),
    supabase.from("v_matches").select(cols).eq("involves_own_team", true).not("own_score", "is", null).order("match_date", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("live_games").select("id, match_id, status, period, opponent_name").neq("status", "saved").order("created_at", { ascending: false }).limit(3),
    supabase.from("feedback").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);
  const upcoming = next.data ?? [];
  const match = upcoming[0];
  const openLive = live.data ?? [];
  const isToday = match?.match_date === today;
  const vs = (m: { own_side: string | null; opponent_name: string | null }) => `${m.own_side === "away" ? "@" : "vs"} ${m.opponent_name ?? "avversario da definire"}`;
  const lastMatch = last.data;

  return (
    <>
      <PageHeader title="Oggi" icon="cronometro">
        {formatDate(today, "long")}
      </PageHeader>
      {isAdmin && <AdminSearch id="cerca-oggi" className="md:hidden" />}

      {openLive.map((g) => (
        <Link
          key={g.id}
          href={`/area-squadra/live/${g.id}`}
          className="striscia-diretta"
        >
          <span className="flex flex-1 items-center gap-3 font-bold">
            <span aria-hidden className="size-2.5 shrink-0 animate-pulse rounded-full bg-loss motion-reduce:animate-none" />
            <span>
              {g.opponent_name ?? "Partita"}
              <span className="block font-medium text-[#abc7b8]">{g.status === "live" ? `Diretta in corso, ${g.period}° periodo` : "Diretta finita, da salvare"}</span>
            </span>
          </span>
          <span className="font-bold text-[#ffa347]">Riprendi</span>
        </Link>
      ))}

      {/* prossima partita: il punto di partenza di chi prende le statistiche */}
      <section className="pannello">
        <div className="space-y-4">
          <p className="font-bold text-accent">{match && isToday ? "Si gioca oggi" : "Prossima partita"}</p>
          {match ? (
            <>
              <div>
                <p className="display text-5xl leading-[0.9]">{vs(match)}</p>
                <p className="mt-2 text-muted">
                  {[
                    formatDate(match.match_date, "long"),
                    formatTime(match.start_time),
                    [match.venue_name, match.venue_city].filter(Boolean).join(", ") || null,
                    match.round_label ?? match.competition_name,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <Link href={`/area-squadra/live?partita=${match.id}`} className="bottone text-lg">
                Inizia le statistiche live
              </Link>
              <div className="flex flex-wrap gap-2 [&>a]:flex-1">
                <Link href={`/admin/grafiche?partita=${match.id}`} className="tasto-piccolo inline-flex items-center justify-center whitespace-nowrap">
                  Presentazione
                </Link>
                {isAdmin && (
                  <Link href={`/admin/partite/${match.id}`} className="tasto-piccolo inline-flex items-center justify-center whitespace-nowrap">
                    Modifica partita
                  </Link>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted">
              Nessuna partita in calendario. Il calendario arriva dal Livescore CSI
              {isAdmin ? (
                <>
                  ; per una partita fuori calendario usa{" "}
                  <Link href="/admin/partite/nuova" className="text-primary hover:underline">
                    Nuova partita
                  </Link>
                </>
              ) : null}
              .
            </p>
          )}
        </div>
        {upcoming.length > 1 && (
          <ul className="voci mt-4 border-t border-border">
            {upcoming.slice(1).map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate">
                  <span className="font-semibold">{vs(m)}</span> <span className="text-muted">· {formatDate(m.match_date, "day-month")}{m.start_time ? ` · ${formatTime(m.start_time)}` : ""}</span>
                </span>
                <Link href={`/area-squadra/live?partita=${m.id}`} className="-my-2 inline-flex min-h-11 shrink-0 items-center pl-4 font-bold text-accent">
                  Live
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {lastMatch && (
        <section className="pannello space-y-3">
          <div className="min-w-0">
            <p className="font-bold text-muted">Ultima partita</p>
            <p className="display flex items-end justify-between gap-3 text-3xl leading-[0.95]">
              {vs(lastMatch)} <span className="shrink-0 text-5xl leading-[0.8] tabular-nums text-accent">{lastMatch.own_score}-{lastMatch.opponent_score}</span>
            </p>
            <p className="mt-1 text-muted">{formatDate(lastMatch.match_date, "long")}</p>
          </div>
          <div className="flex flex-wrap gap-2 [&>a]:flex-1">
            <Link href={`/admin/grafiche?partita=${lastMatch.id}`} className="tasto-piccolo inline-flex items-center justify-center whitespace-nowrap text-accent">
              Grafiche del dopo partita
            </Link>
            <Link href={`/partite/${lastMatch.id}`} className="tasto-piccolo inline-flex items-center justify-center whitespace-nowrap">
              Pagina della partita
            </Link>
          </div>
        </section>
      )}

      {isAdmin && (
        <>
      {(newFeedback.count ?? 0) > 0 && (
        <Link href="/admin/feedback" className="block">
          <Notice>
            {newFeedback.count === 1 ? "C'è 1 feedback nuovo" : `Ci sono ${newFeedback.count} feedback nuovi`} da leggere
          </Notice>
        </Link>
      )}

      <section>
        <SectionTitle>Scorciatoie</SectionTitle>
        <ul className="scorciatoie">
          {(
            [
              { href: "/admin/partite", label: "Partite", hint: "Calendario e risultati", art: "calendario" },
              { href: "/admin/giocatori", label: "Giocatori", hint: "Roster, foto, alias", art: "squadra" },
              { href: "/admin/area-squadra", label: "Area squadra", hint: "Allenamenti e paste", art: "area" },
              { href: "/admin/stagioni", label: "Classifiche", hint: "Stagioni e regole", art: "classifica" },
            ] as const
          ).map((s) => (
            <li key={s.href}>
              <Link href={s.href} className="pannello press">
                <MenuArt name={s.art} />
                <b>{s.label}</b>
                {s.hint}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <form action={refreshPublicSite}>
          <button type="submit" className="tasto-piccolo">
            Aggiorna il sito pubblico
          </button>
        </form>
        <p className="text-sm text-muted">
          {refreshed ? "Pagine pubbliche aggiornate: i dati nuovi si vedono da subito." : "Serve solo dopo modifiche fatte fuori dall'admin (script, database): le pagine si aggiornano subito invece che entro un'ora."}
        </p>
      </div>
        </>
      )}
    </>
  );
}
