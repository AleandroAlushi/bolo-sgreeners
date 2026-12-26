/** La rosa della stagione per le pagine Squadra: giocatori e staff. Funzioni pure. */
import type { RosterBadge } from "@/components/player";
import type { RosterGridItem } from "@/components/roster-grid";
import type { RosterEntry } from "@/lib/data/players";

/** I giocatori della stagione. "Nuovo" vale solo dalla seconda stagione in archivio in poi. */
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
      // solo la foto di questa stagione: senza, restano le iniziali
      photoPath: p.season_photo_path,
      videoPath: p.season_video_path,
      badges,
      awayUntil: p.away_until,
      awayNote: p.away_note,
    };
  });
}

/** Chi non è attivo (es. uno dello staff che gioca una partita perché mancano giocatori) non compare. */
export const activeRoster = (roster: RosterEntry[]) => roster.filter((p) => p.is_active !== false);

/** Il ruolo dello staff in una parola. */
export function staffPrint(role: string): string {
  if (/^vice/i.test(role)) return "Vice";
  if (/allenatore|coach/i.test(role)) return "Coach";
  if (/statistic/i.test(role)) return "Stats";
  return role.trim().split(/\s+/)[0] ?? "Staff";
}
