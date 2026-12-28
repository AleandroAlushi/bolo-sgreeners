/** La rosa della stagione per le pagine Squadra: giocatori e staff. Funzioni pure. */
import type { RosterBadge } from "@/components/player";
import type { RosterGridItem } from "@/components/roster-grid";
import type { Helper } from "@/components/scene/banner";
import { jerseyName } from "@/components/scene/jersey";
import { PEOPLE } from "@/components/scene/people-list";
import type { RosterEntry, StaffEntry } from "@/lib/data/players";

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

/** Chi può rimettere su il banner della partita quando cade: giocatori e staff della stagione di cui c'è il modello 3D. */
export function bannerHelpers(roster: RosterEntry[], staff: StaffEntry[]): Helper[] {
  const players = activeRoster(roster).flatMap((p): Helper[] =>
    p.player_slug && p.last_name && p.jersey_number && !p.staff_role
      ? [{ slug: p.player_slug, nick: p.nickname ?? p.last_name, name: jerseyName(p.player_slug, p.last_name), number: p.jersey_number, away: p.away_until }]
      : [],
  );
  const others = staff.flatMap((p): Helper[] => {
    const slug = p.player_slug ?? p.slug;
    if (!slug || !p.last_name) return [];
    const name = jerseyName(slug, p.last_name);
    return [{ slug, nick: name, name, role: staffPrint(p.role ?? "Staff") }];
  });
  return [...players, ...others.filter((s) => !players.some((p) => p.slug === s.slug))].filter((h) => PEOPLE.has(h.slug));
}
