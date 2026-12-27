import { and, eq, gte, isNotNull, sql } from "drizzle-orm";
import {
  getDb,
  missionCompletions,
  missions,
  profiles,
  territories,
  territoryInfluences,
} from "@/db";
import { ACTIVE_CITY } from "@/lib/city-config";
import { calculateLevelFromXp } from "@/lib/game-rules";

export type LeaderboardPeriod = "all" | "week";

export interface CityLeaderboardStat {
  id: string;
  username: string;
  displayName: string;
  cityKey: string;
  xp: number;
  influence?: number;
  ownedTerritories?: number;
  avatarColor?: string | null;
}

export interface LeaderboardPlayerAhead {
  id: string;
  username: string;
  displayName: string;
  xp: number;
  rank: number;
}

export interface LeaderboardEntry {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string | null;
  level: number;
  xp: number;
  influence: number;
  ownedTerritories: number;
  rank: number;
  isCurrentUser: boolean;
}

export interface LeaderboardCurrentUser extends LeaderboardEntry {
  playerAhead: LeaderboardPlayerAhead | null;
  xpToAhead: number | null;
}

export interface CityLeaderboard {
  period: LeaderboardPeriod;
  entries: LeaderboardEntry[];
  currentUser: LeaderboardCurrentUser | null;
}

/** Monday 00:00 UTC of the week containing `now`, matching leaderboard week resets. */
export function getWeekStartUtc(now: Date = new Date()): Date {
  const weekStart = new Date(now);
  weekStart.setUTCHours(0, 0, 0, 0);
  weekStart.setUTCDate(
    weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7),
  );
  return weekStart;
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
): CityLeaderboard {
  const seen = new Set<string>();
  const rows = stats
    .filter((stat) => stat.cityKey === activeCityKey && !seen.has(stat.id))
    .map((stat) => {
      seen.add(stat.id);
      return {
        id: stat.id,
        username: stat.username,
        displayName: stat.displayName,
        avatarColor: stat.avatarColor ?? null,
        xp: stat.xp,
        level: calculateLevelFromXp(stat.xp),
        influence: Math.max(0, stat.influence ?? 0),
        ownedTerritories: Math.max(0, stat.ownedTerritories ?? 0),
      };
    })
    .sort(
      (a, b) =>
        b.xp - a.xp ||
        b.influence - a.influence ||
        a.username.localeCompare(b.username),
    );

  const entries: LeaderboardEntry[] = rows.map((row, index) => ({
    ...row,
    rank: index + 1,
    isCurrentUser: row.id === currentProfileId,
  }));
  const visible = entries.slice(0, 50);
  const own = entries.find((row) => row.id === currentProfileId);
  if (own && !visible.some((row) => row.id === own.id)) visible.push(own);

  const aheadEntry = own && own.rank > 1 ? entries[own.rank - 2] ?? null : null;
  const currentUser: LeaderboardCurrentUser | null = own
    ? {
        ...own,
        playerAhead: aheadEntry
          ? {
              id: aheadEntry.id,
              username: aheadEntry.username,
              displayName: aheadEntry.displayName,
              xp: aheadEntry.xp,
              rank: aheadEntry.rank,
            }
          : null,
        xpToAhead: aheadEntry ? Math.max(0, aheadEntry.xp - own.xp) : null,
      }
    : null;

  return { period, entries: visible, currentUser };
}

export async function getLeaderboard(
  period: LeaderboardPeriod,
  currentProfileId: string,
  now: Date = new Date(),
): Promise<CityLeaderboard> {
  const db = getDb();
  const since = getWeekStartUtc(now);

  const cityScope = [eq(territories.cityKey, ACTIVE_CITY.key)];
  if (period === "week") {
    cityScope.push(gte(missionCompletions.completedAt, since));
  }

  const [xpRows, influenceRows, ownedRows] = await Promise.all([
    db
      .select({
        id: profiles.id,
        username: profiles.username,
        displayName: profiles.displayName,
        avatarColor: profiles.avatarColor,
        cityKey: territories.cityKey,
        xp: sql<number>`coalesce(sum(${missionCompletions.earnedXp}), 0)`.mapWith(
          Number,
        ),
      })
      .from(missionCompletions)
      .innerJoin(missions, eq(missionCompletions.missionId, missions.id))
      .innerJoin(territories, eq(missions.territoryId, territories.id))
      .innerJoin(profiles, eq(missionCompletions.userId, profiles.id))
      .where(and(...cityScope))
      .groupBy(
        profiles.id,
        profiles.username,
        profiles.displayName,
        profiles.avatarColor,
        territories.cityKey,
      ),
    period === "week"
      ? db
          .select({
            userId: missionCompletions.userId,
            influence: sql<number>`coalesce(sum(${missionCompletions.earnedInfluence}), 0)`.mapWith(
              Number,
            ),
          })
          .from(missionCompletions)
          .innerJoin(missions, eq(missionCompletions.missionId, missions.id))
          .innerJoin(territories, eq(missions.territoryId, territories.id))
          .where(and(...cityScope))
          .groupBy(missionCompletions.userId)
      : db
          .select({
            userId: territoryInfluences.userId,
            influence: sql<number>`coalesce(sum(${territoryInfluences.influenceScore}), 0)`.mapWith(
              Number,
            ),
          })
          .from(territoryInfluences)
          .innerJoin(
            territories,
            eq(territoryInfluences.territoryId, territories.id),
          )
          .where(eq(territories.cityKey, ACTIVE_CITY.key))
          .groupBy(territoryInfluences.userId),
    db
      .select({
        userId: territories.ownerId,
        owned: sql<number>`count(*)`.mapWith(Number),
      })
      .from(territories)
      .where(
        and(
          eq(territories.cityKey, ACTIVE_CITY.key),
          isNotNull(territories.ownerId),
        ),
      )
      .groupBy(territories.ownerId),
  ]);

  const influenceByUser = new Map(
    influenceRows.map((row) => [row.userId, row.influence]),
  );
  const ownedByUser = new Map(
    ownedRows
      .map((row) => [row.userId, row.owned] as const)
      .filter((entry): entry is readonly [string, number] => entry[0] !== null),
  );

  const stats: CityLeaderboardStat[] = xpRows.map((row) => ({
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    avatarColor: row.avatarColor,
    cityKey: row.cityKey,
    xp: row.xp,
    influence: influenceByUser.get(row.id) ?? 0,
    ownedTerritories: ownedByUser.get(row.id) ?? 0,
  }));

  return buildCityLeaderboard(
    stats,
    ACTIVE_CITY.key,
    period,
    currentProfileId,
  );
}

export async function getOwnedTerritoryCount(profileId: string) {
  const db = getDb();
  const [result] = await db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(territories)
    .where(
      and(
        eq(territories.ownerId, profileId),
        eq(territories.cityKey, ACTIVE_CITY.key),
      ),
    );
  return result?.count ?? 0;
}
