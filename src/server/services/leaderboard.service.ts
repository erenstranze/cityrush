import { and, eq, gte, sql } from "drizzle-orm";
import { getDb, missionCompletions, missions, profiles, territories } from "@/db";
import { ACTIVE_CITY } from "@/lib/city-config";
import { calculateLevelFromXp } from "@/lib/game-rules";

export type LeaderboardPeriod = "all" | "week";

export interface CityLeaderboardStat {
  id: string;
  username: string;
  displayName: string;
  cityKey: string;
  xp: number;
}

export interface LeaderboardEntry extends Omit<CityLeaderboardStat, "cityKey"> {
  level: number;
  rank: number;
  isCurrentUser: boolean;
}

/**
 * Drops stats for other cities before ranking. The database query is also
 * city-scoped; this guard keeps unrelated city rows out if query plumbing changes.
 */
export function buildCityLeaderboard(
  stats: CityLeaderboardStat[],
  activeCityKey: string,
  period: LeaderboardPeriod,
  currentProfileId: string,
) {
  const rows = stats
    .filter((stat) => stat.cityKey === activeCityKey)
    .map((stat) => ({
      id: stat.id,
      username: stat.username,
      displayName: stat.displayName,
      xp: stat.xp,
      level: calculateLevelFromXp(stat.xp),
    }))
    .sort((a, b) => b.xp - a.xp || a.username.localeCompare(b.username));

  const entries = rows.map((row, index) => ({
    ...row,
    rank: index + 1,
    isCurrentUser: row.id === currentProfileId,
  }));
  const visible = entries.slice(0, 50);
  const own = entries.find((row) => row.id === currentProfileId);
  if (own && !visible.some((row) => row.id === own.id)) visible.push(own);

  return { period, entries: visible, currentUser: own ?? null };
}

export async function getLeaderboard(
  period: LeaderboardPeriod,
  currentProfileId: string,
) {
  const db = getDb();
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - ((since.getUTCDay() + 6) % 7));

  const cityScope = [eq(territories.cityKey, ACTIVE_CITY.key)];
  if (period === "week") {
    cityScope.push(gte(missionCompletions.completedAt, since));
  }

  const stats = await db
    .select({
      id: profiles.id,
      username: profiles.username,
      displayName: profiles.displayName,
      cityKey: territories.cityKey,
      xp: sql<number>`coalesce(sum(${missionCompletions.earnedXp}), 0)`.mapWith(Number),
    })
    .from(missionCompletions)
    .innerJoin(missions, eq(missionCompletions.missionId, missions.id))
    .innerJoin(territories, eq(missions.territoryId, territories.id))
    .innerJoin(profiles, eq(missionCompletions.userId, profiles.id))
    .where(and(...cityScope))
    .groupBy(profiles.id, profiles.username, profiles.displayName, territories.cityKey);

  return buildCityLeaderboard(stats, ACTIVE_CITY.key, period, currentProfileId);
}

export async function getOwnedTerritoryCount(profileId: string) {
  const db = getDb();
  const [result] = await db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(territories).where(and(eq(territories.ownerId, profileId), eq(territories.cityKey, ACTIVE_CITY.key)));
  return result?.count ?? 0;
}
