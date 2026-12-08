import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { fixGroupPoints } from "@/lib/domain/playoff";
import { DATA_TAG, db, dbReady } from "./core";

export interface GroupRow {
  key: string; // "csi-<id>"
  csiTeamId: number;
  teamId: string | null;
  position: number;
  name: string;
  shortName: string;
  logo: string | null;
  isOwn: boolean;
  played: number;
  wins: number;
  losses: number;
  otLosses: number;
  points: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  quotient: number;
}

export interface CompetitionGroup {
  name: string; // "Girone A"
  isOwn: boolean;
  rows: GroupRow[];
  /** punti fatti/subiti ricalcolati dai risultati (bug dei supplementari del Livescore) */
  pointsFixed: boolean;
  asOf: string | null;
}

/**
 * Classifiche di tutti i gironi delle competizioni di una stagione (tabelle csi_group_*, scritte da
 * `npm run livescore:update`), per competizione. Vuoto se non ci sono (stagioni vecchie, o database
 * senza le tabelle, es. nell'anteprima prima del merge).
 */
export async function getCompetitionGroups(seasonId: string): Promise<Record<string, CompetitionGroup[]>> {
  "use cache";
  cacheLife("hours");
  cacheTag(DATA_TAG);
  if (!dbReady()) return {};
  const client = db();
  const { data: comps } = await client.from("competitions").select("id").eq("season_id", seasonId);
  const ids = (comps ?? []).map((c) => c.id);
  if (ids.length === 0) return {};
  const [standings, results, teams] = await Promise.all([
    client.from("csi_group_standings").select("*").in("competition_id", ids).order("group_name").order("position"),
    client.from("csi_group_results").select("competition_id, group_name, home_csi_team_id, away_csi_team_id, home_score, away_score").in("competition_id", ids),
    client.from("teams").select("id, name, short_name, is_own_team, logo_path"),
  ]);
  if (standings.error || results.error || teams.error || !standings.data.length) return {};
  const ownTeamId = teams.data.find((t) => t.is_own_team)?.id ?? null;

  const out: Record<string, CompetitionGroup[]> = {};
  for (const competitionId of ids) {
    const rows = standings.data.filter((s) => s.competition_id === competitionId);
    if (rows.length === 0) continue;
    const groups: CompetitionGroup[] = [];
    for (const name of [...new Set(rows.map((r) => r.group_name))].sort()) {
      const gRows = rows.filter((r) => r.group_name === name);
      const gResults = results.data.filter((r) => r.competition_id === competitionId && r.group_name === name);
      const fixed = fixGroupPoints(
        gRows.map((r) => ({ ...r, points: Number(r.points) })),
        gResults,
      );
      groups.push({
        name,
        isOwn: gRows.some((r) => r.is_own_group),
        pointsFixed: fixed.changed,
        asOf: gRows[0]?.as_of ?? null,
        rows: fixed.rows.map((r) => {
          const team = r.team_id ? teams.data.find((t) => t.id === r.team_id) : undefined;
          const isOwn = r.team_id !== null && r.team_id === ownTeamId;
          return {
            key: `csi-${r.csi_team_id}`,
            csiTeamId: r.csi_team_id,
            teamId: r.team_id,
            position: r.position,
            name: isOwn ? (team?.name ?? r.team_name) : r.team_name,
            shortName: isOwn ? (team?.name ?? r.team_name) : (team?.short_name ?? team?.name ?? r.team_name),
            logo: r.logo_path ?? team?.logo_path ?? null,
            isOwn,
            played: r.played,
            wins: r.wins,
            losses: r.losses,
            otLosses: r.ot_losses,
            points: r.points,
            pointsFor: r.points_for,
            pointsAgainst: r.points_against,
            pointDiff: r.point_diff,
            quotient: r.quotient,
          };
        }),
      });
    }
    out[competitionId] = groups;
  }
  return out;
}
