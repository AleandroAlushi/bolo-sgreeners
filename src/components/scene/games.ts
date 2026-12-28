import type { MatchView } from "@/lib/data/matches";
import { formatDate, formatTime } from "@/lib/domain/format";
import { teamLogo } from "@/lib/team-logo";

/** Una partita nostra, ridotta a quello che serve alle scene. */
export interface SceneGame {
  id: string;
  /** "16 gen" */
  day: string;
  /** "sabato 16 gennaio" */
  date: string;
  time: string | null;
  home: boolean;
  opponent: string;
  logo: string | null;
  own: number | null;
  opp: number | null;
}

/** Le nostre partite in ordine di data; i nomi brevi (senza sponsor) arrivano dalla classifica. */
export function sceneGames(matches: MatchView[], shortNames: Record<string, string> = {}): SceneGame[] {
  return matches
    .filter((m) => m.involves_own_team && m.id)
    .sort((a, b) => (a.match_date ?? "9999").localeCompare(b.match_date ?? "9999") || (a.start_time ?? "").localeCompare(b.start_time ?? ""))
    .map((m) => {
      const home = m.own_side === "home";
      const played = m.own_result !== null;
      return {
        id: m.id!,
        day: m.match_date ? formatDate(m.match_date, "day-month") : "da fissare",
        date: m.match_date ? formatDate(m.match_date, "long").replace(/\s\d{4}$/, "") : "data da fissare",
        time: formatTime(m.start_time),
        home,
        opponent: shortNames[(home ? m.away_team_id : m.home_team_id) ?? ""] ?? m.opponent_name ?? "Avversari",
        logo: teamLogo(home ? m.away_team_logo : m.home_team_logo)?.src ?? null,
        own: played ? m.own_score : null,
        opp: played ? m.opponent_score : null,
      };
    });
}

const PLACES = ["Primi", "Secondi", "Terzi", "Quarti", "Quinti"];
/** Le scritte del nastro sul ponte: "Primi in classifica", "8 vinte", "0 perse"; per le stagioni finite "2° posto". */
export function seasonWords(season: { slug: string; is_current?: boolean; played: number; wins: number; losses: number }, position?: number | null): string[] {
  if (!season.played) return [`Stagione ${season.slug}`];
  const place = position ? [season.is_current !== false && PLACES[position - 1] ? `${PLACES[position - 1]} in classifica` : `${position}° posto`] : [`Stagione ${season.slug}`];
  return [...place, `${season.wins} ${season.wins === 1 ? "vinta" : "vinte"}`, `${season.losses} ${season.losses === 1 ? "persa" : "perse"}`].map((x) => x.toUpperCase());
}
