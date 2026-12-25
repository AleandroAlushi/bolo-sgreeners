import type { MatchView } from "@/lib/data/matches";
import { formatDate, formatTime } from "@/lib/domain/format";
import { publicMediaUrl } from "@/lib/media";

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
        logo: publicMediaUrl(home ? m.away_team_logo : m.home_team_logo),
        own: played ? m.own_score : null,
        opp: played ? m.opponent_score : null,
      };
    });
}
