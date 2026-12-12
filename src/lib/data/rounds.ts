import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { DATA_TAG, db, dbReady, unwrap } from "./core";
import { getLeagueResults, getSeasonMatches, type LeagueResult, type MatchView } from "./matches";

/** Partita del girone (dal Livescore CSI) con i link già pronti. */
export interface RoundMatch extends LeagueResult {
  /** pagina della partita: la nostra (/partite/…) o la scheda della partita del girone */
  href: string | null;
  homeHref: string | null;
  awayHref: string | null;
}

/** La nostra partita corrispondente a un risultato del girone: per codice CSI, se no per data e avversario. */
function ownMatchFor(r: LeagueResult, own: MatchView[]): MatchView | undefined {
  if (!r.home_is_own && !r.away_is_own) return undefined;
  const opponent = r.home_is_own ? r.away_team_id : r.home_team_id;
  return (
    (r.csi_match_id ? own.find((m) => m.csi_match_id === r.csi_match_id) : undefined) ??
    own.find((m) => m.match_date === r.match_date && m.opponent_id === opponent)
  );
}

/** Indirizzo della scheda di una partita del girone (il numero della gara sul Livescore). */
export const leagueMatchPath = (seasonSlug: string, r: Pick<LeagueResult, "csi_match_id">) =>
  r.csi_match_id ? `/stagioni/${seasonSlug}/giornate/${r.csi_match_id}` : null;

/**
 * Tutte le partite del nostro girone con i link: le nostre portano alla pagina della partita,
 * le altre alla scheda della partita del girone; le squadre alla loro scheda.
 */
export async function getRoundMatches(seasonId: string, seasonSlug: string): Promise<RoundMatch[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATA_TAG);
  if (!dbReady()) return [];
  const [league, matches, teams] = await Promise.all([getLeagueResults(seasonId), getSeasonMatches(seasonId), db().from("teams").select("id, slug")]);
  const slugs = new Map(unwrap(teams, "le squadre").map((t) => [t.id, t.slug]));
  const own = matches.filter((m) => m.involves_own_team);
  const teamHref = (id: string | null, isOwn: boolean | null) =>
    isOwn ? `/stagioni/${seasonSlug}/squadra` : id && slugs.get(id) ? `/stagioni/${seasonSlug}/classifica/${slugs.get(id)}` : null;
  return league.map((r) => {
    const mine = ownMatchFor(r, own);
    return {
      ...r,
      href: mine?.id ? `/partite/${mine.id}` : leagueMatchPath(seasonSlug, r),
      homeHref: teamHref(r.home_team_id, r.home_is_own),
      awayHref: teamHref(r.away_team_id, r.away_is_own),
    };
  });
}

/** Numeri delle gare del girone (per i parametri statici delle schede partita). */
export async function getLeagueMatchIds(seasonId: string): Promise<number[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATA_TAG);
  const league = await getLeagueResults(seasonId);
  return league.map((r) => r.csi_match_id).filter((x): x is number => typeof x === "number");
}
