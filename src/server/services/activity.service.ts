import { and, desc, eq, isNull, lt, or } from "drizzle-orm";
import { activityEvents, getDb, missions, profiles, territories, type CityRushDb } from "@/db";
import { ACTIVE_CITY } from "@/lib/city-config";
import type { ActivityType } from "@/types/game";

export type DbExecutor = Pick<
  CityRushDb,
  "select" | "insert" | "update" | "delete"
>;

export interface CreateActivityEventInput {
  actorId: string;
  territoryId?: string | null;
  missionId?: string | null;
  type: ActivityType;
  metadata?: Record<string, unknown>;
}

export async function createActivityEvent(
  executor: DbExecutor,
  input: CreateActivityEventInput,
) {
  const [created] = await executor
    .insert(activityEvents)
    .values({
      actorId: input.actorId,
      territoryId: input.territoryId ?? null,
      missionId: input.missionId ?? null,
      type: input.type,
      metadata: input.metadata ?? {},
    })
    .returning();

  return created;
}

export async function getRecentActivityEvents(limit = 30) {
  const db = getDb();
  return db
    .select()
    .from(activityEvents)
    .orderBy(desc(activityEvents.createdAt))
    .limit(limit);
}

export async function getActivityPage(cursor?: string | null, limit = 20) {
  const db = getDb();
  const parsed = cursor ? JSON.parse(Buffer.from(cursor, "base64url").toString()) as { createdAt: string; id: string } : null;
  const rows = await db
    .select({
      id: activityEvents.id,
      type: activityEvents.type,
      metadata: activityEvents.metadata,
      createdAt: activityEvents.createdAt,
      actorName: profiles.displayName,
      username: profiles.username,
      territoryName: territories.name,
      missionTitle: missions.title,
    })
    .from(activityEvents)
    .innerJoin(profiles, eq(activityEvents.actorId, profiles.id))
    .leftJoin(territories, eq(activityEvents.territoryId, territories.id))
    .leftJoin(missions, eq(activityEvents.missionId, missions.id))
    .where(and(
      or(isNull(activityEvents.territoryId), eq(territories.cityKey, ACTIVE_CITY.key)),
      parsed
        ? or(
            lt(activityEvents.createdAt, new Date(parsed.createdAt)),
            and(
              eq(activityEvents.createdAt, new Date(parsed.createdAt)),
              lt(activityEvents.id, parsed.id),
            ),
          )
        : undefined,
    ))
    .orderBy(desc(activityEvents.createdAt), desc(activityEvents.id))
    .limit(limit + 1);
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return {
    items,
    nextCursor:
      hasMore && last
        ? Buffer.from(
            JSON.stringify({ createdAt: last.createdAt.toISOString(), id: last.id }),
          ).toString("base64url")
        : null,
  };
}
