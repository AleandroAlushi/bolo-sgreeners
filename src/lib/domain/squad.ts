/** La rosa della stagione per le pagine Squadra: figurine e campo ruolo per ruolo. Funzioni pure. */
import type { RosterBadge } from "@/components/player";
import type { RosterGridItem } from "@/components/roster-grid";
import type { RosterEntry } from "@/lib/data/players";
import { publicMediaUrl, videoPosterUrl } from "@/lib/media";
import type { CourtLineup } from "./lineups";

const ROLES = [
  ["play", "Playmaker", /^play/i],
  ["guardie", "Guardie", /^(guardia|combo)/i],
  ["ali", "Ali piccole", /^ala( piccola)?$/i],
  ["lunghi", "Ali grandi", /^ala (grande|\/)/i],
  ["centri", "Centri", /^(centro|pivot)/i],
] as const;

/** Un gruppo per ruolo, dal playmaker al centro; al massimo cinque per ruolo, prima chi ha giocato di più. */
export function roleLineups(roster: RosterEntry[]): CourtLineup[] {
  return ROLES.flatMap(([id, label, match]): CourtLineup[] => {
    const players = roster
      .filter((p) => p.jersey_number && p.player_slug && match.test(p.role ?? ""))
      .sort((a, b) => (b.games ?? 0) - (a.games ?? 0) || Number(a.jersey_number) - Number(b.jersey_number))
      .slice(0, 5)
      .map((p) => ({
        slug: p.player_slug!,
        name: p.nickname ?? p.last_name!,
        role: p.role,
        value: p.jersey_number!,
        score: null,
        detail: [`${p.first_name} ${p.last_name}`, p.games ? `${p.games} ${p.games === 1 ? "partita" : "partite"}` : null, p.is_captain ? "capitano" : p.is_vice_captain ? "vice capitano" : null].filter(Boolean).join(", "),
        photo: videoPosterUrl(p.season_video_path) ?? publicMediaUrl(p.season_photo_path ?? p.photo_path),
      }));
    return players.length ? [{ id, label: players.length === 1 && id === "guardie" ? "Guardia" : label, caption: "Tocca un giocatore per aprire il suo profilo.", players }] : [];
  });
}

/** La pagina "Per ruolo" ha senso solo se i ruoli ci sono. */
export const hasRoles = (roster: RosterEntry[]) => roleLineups(roster).length > 1;

/** Figurine della stagione. "Nuovo" vale solo dalla seconda stagione in archivio in poi. */
export function rosterItems(roster: RosterEntry[], seasonSlug: string, firstSeason: string | undefined): RosterGridItem[] {
  return roster.map((p) => {
    const badges: RosterBadge[] = [];
    if (p.is_captain) badges.push("captain");
    if (p.is_vice_captain) badges.push("vice");
    if (p.staff_role) badges.push("staff");
    else if (p.first_season_slug === seasonSlug && seasonSlug !== firstSeason) badges.push("new");
    return {
      slug: p.player_slug!,
      firstName: p.first_name!,
      lastName: p.last_name!,
      nickname: p.nickname,
      jersey: p.jersey_number,
      role: p.role,
      // solo la foto di questa stagione: senza, la figurina resta vuota
      photoPath: p.season_photo_path,
      videoPath: p.season_video_path,
      badges,
      awayUntil: p.away_until,
      awayNote: p.away_note,
    };
  });
}

/** Chi non è attivo (es. uno dello staff che gioca una partita perché mancano giocatori) non ha la figurina. */
export const activeRoster = (roster: RosterEntry[]) => roster.filter((p) => p.is_active !== false);

/** Il ruolo dello staff stampato sulla maglietta: una parola, come sulle felpe vere. */
export function staffPrint(role: string): string {
  if (/^vice/i.test(role)) return "Vice";
  if (/allenatore|coach/i.test(role)) return "Coach";
  if (/statistic/i.test(role)) return "Stats";
  return role.trim().split(/\s+/)[0] ?? "Staff";
}
