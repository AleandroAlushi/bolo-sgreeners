import "server-only";
import { talentFrom, type Player } from "@/game/tiro/career";
import { activeRoster } from "@/lib/domain/squad";
import { getPlayers, getSeasonRoster } from "./players";
import { getFeaturedSeason } from "./seasons";

/** I giocatori del gioco del tiro: la rosa della stagione in corso, con le doti prese dalle statistiche di sempre. */
export async function getShooters(): Promise<Player[]> {
  const { featured } = await getFeaturedSeason();
  if (!featured) return [];
  const [roster, players] = await Promise.all([getSeasonRoster(featured.id), getPlayers()]);
  return activeRoster(roster)
    .filter((p) => p.player_slug && p.jersey_number)
    .map((p) => ({
      slug: p.player_slug!,
      name: p.nickname ?? p.first_name ?? p.last_name!,
      shirt: p.last_name ?? "",
      number: p.jersey_number,
      role: p.role,
      talent: talentFrom(players.find((x) => x.id === p.player_id)?.career ?? null),
      away: p.away_until,
    }));
}
