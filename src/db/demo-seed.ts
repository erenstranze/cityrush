import { and, eq, inArray, notInArray } from "drizzle-orm";
import { ACTIVE_CITY } from "@/lib/city-config";
import {
  DEMO_USERNAMES,
  buildDemoSeedPlan,
  demoUuid,
  type DemoSeedPlan,
} from "./demo-seed-plan";
import {
  activityEvents,
  missionCompletions,
  missionSessions,
  missions,
  notifications,
  profiles,
  territories,
  territoryInfluences,
} from "./schema";
import type { CityRushDb } from "./index";

export type DemoSeedExecutor = Pick<
  CityRushDb,
  "select" | "insert" | "update" | "delete"
>;

export interface DemoSeedSummary {
  players: number;
  completions: number;
  influences: number;
  activities: number;
  demoOwnedTerritories: number;
  plan: DemoSeedPlan;
}

/**
 * Replaces only `demo_player_*` game state with the deterministic demo race.
 *
 * Real profiles, their completions, Influence, activity and ownership are
 * never modified. Existing demo profile rows keep their original ids (so
 * legacy demo accounts update in place instead of duplicating), while newly
 * inserted demo rows use stable UUIDs derived from their username.
 */
export async function seedDemoPlayers(
  tx: DemoSeedExecutor,
  now: Date = new Date(),
): Promise<DemoSeedSummary> {
  const existingProfiles = await tx
    .select({
      id: profiles.id,
      username: profiles.username,
      isDemo: profiles.isDemo,
      authUserId: profiles.authUserId,
    })
    .from(profiles)
    .where(inArray(profiles.username, DEMO_USERNAMES));

  // Never overwrite a real account that happens to share a demo username.
  for (const row of existingProfiles) {
    if (!row.isDemo || row.authUserId !== null) {
      throw new Error(
        `Refusing to seed demo username "${row.username}": it belongs to a real profile.`,
      );
    }
  }

  const existingDemoIds = existingProfiles.map((row) => row.id);
  const existingDemoProfileIds = Object.fromEntries(
    existingProfiles.map((row) => [row.username, row.id]),
  );

  const territoryRows = await tx
    .select({
      id: territories.id,
      slug: territories.slug,
      name: territories.name,
      captureThreshold: territories.captureThreshold,
      ownerId: territories.ownerId,
      ownerInfluence: territories.ownerInfluence,
    })
    .from(territories)
    .where(eq(territories.cityKey, ACTIVE_CITY.key));

  if (territoryRows.length === 0) {
    throw new Error(
      "No city territories found. Seed Eskişehir territories before demo players.",
    );
  }

  const territoryBySlug = new Map(
    territoryRows.map((territory) => [territory.slug, territory]),
  );

  const realInfluences = await tx
    .select({
      territorySlug: territories.slug,
      userId: territoryInfluences.userId,
      influenceScore: territoryInfluences.influenceScore,
    })
    .from(territoryInfluences)
    .innerJoin(territories, eq(territoryInfluences.territoryId, territories.id))
    .where(
      and(
        eq(territories.cityKey, ACTIVE_CITY.key),
        existingDemoIds.length > 0
          ? notInArray(territoryInfluences.userId, existingDemoIds)
          : undefined,
      ),
    );

  const plan = buildDemoSeedPlan({
    now,
    territories: territoryRows.map((territory) => ({
      slug: territory.slug,
      name: territory.name,
      captureThreshold: territory.captureThreshold,
      ownerId: territory.ownerId,
      ownerInfluence: territory.ownerInfluence,
    })),
    existingInfluences: realInfluences,
    existingDemoProfileIds,
  });

  for (const player of plan.players) {
    const profileValues = {
      displayName: player.displayName,
      avatarColor: player.avatarColor,
      bio: player.bio,
      xp: player.xp,
      level: player.level,
      isDemo: true,
      authUserId: null,
      createdAt: player.joinedAt,
      updatedAt: now,
    };

    await tx
      .insert(profiles)
      .values({
        id: player.id,
        username: player.username,
        ...profileValues,
      })
      .onConflictDoUpdate({
        target: profiles.username,
        set: profileValues,
      });
  }

  const demoIds = plan.players.map((player) => player.id);

  // Replace only demo-owned history so repeated runs never duplicate rows or
  // accumulate stale Influence/completions from old seeds.
  await tx
    .delete(missionCompletions)
    .where(inArray(missionCompletions.userId, demoIds));
  await tx
    .delete(missionSessions)
    .where(inArray(missionSessions.userId, demoIds));
  await tx
    .delete(activityEvents)
    .where(inArray(activityEvents.actorId, demoIds));
  await tx
    .delete(notifications)
    .where(inArray(notifications.userId, demoIds));
  await tx
    .delete(territoryInfluences)
    .where(inArray(territoryInfluences.userId, demoIds));

  const missionSlugs = [
    ...new Set(
      plan.players.flatMap((player) =>
        player.completions.map((completion) => completion.missionSlug),
      ),
    ),
  ];
  const missionRows =
    missionSlugs.length > 0
      ? await tx
          .select({ id: missions.id, slug: missions.slug })
          .from(missions)
          .where(inArray(missions.slug, missionSlugs))
      : [];
  const missionBySlug = new Map(
    missionRows.map((mission) => [mission.slug, mission.id]),
  );

  for (const player of plan.players) {
    for (const completion of player.completions) {
      const missionId = missionBySlug.get(completion.missionSlug);
      if (!missionId) {
        throw new Error(
          `Mission "${completion.missionSlug}" is missing. Run the city seed first.`,
        );
      }
      await tx.insert(missionCompletions).values({
        id: completion.id,
        userId: player.id,
        missionId,
        earnedXp: completion.earnedXp,
        earnedInfluence: completion.earnedInfluence,
        completedAt: completion.completedAt,
      });
    }

    for (const influence of player.influences) {
      const territory = territoryBySlug.get(influence.territorySlug);
      if (!territory) {
        throw new Error(
          `Territory "${influence.territorySlug}" is missing. Run the city seed first.`,
        );
      }
      await tx.insert(territoryInfluences).values({
        id: demoUuid(
          "influence",
          `${player.username}:${influence.territorySlug}`,
        ),
        territoryId: territory.id,
        userId: player.id,
        influenceScore: influence.influenceScore,
        updatedAt: now,
      });
    }

    const activityValues = player.activities.map((activity) => {
      const territory = activity.territorySlug
        ? territoryBySlug.get(activity.territorySlug)
        : null;
      const missionId = activity.missionSlug
        ? missionBySlug.get(activity.missionSlug)
        : null;
      return {
        id: activity.id,
        actorId: player.id,
        territoryId: territory?.id ?? null,
        missionId: missionId ?? null,
        type: activity.type,
        metadata: activity.metadata,
        createdAt: activity.createdAt,
      };
    });

    if (activityValues.length > 0) {
      await tx.insert(activityEvents).values(activityValues);
    }
  }

  const existingDemoIdSet = new Set(existingDemoIds);

  for (const ownership of plan.ownership) {
    const territory = territoryBySlug.get(ownership.territorySlug);
    if (!territory) continue;

    const isDemoOwned = ownership.ownerUsername !== null;
    const wasDemoOwned =
      territory.ownerId !== null && existingDemoIdSet.has(territory.ownerId);

    if (isDemoOwned) {
      await tx
        .update(territories)
        .set({
          ownerId: ownership.ownerId,
          ownerInfluence: ownership.ownerInfluence,
          capturedAt: ownership.capturedAt,
          updatedAt: now,
        })
        .where(eq(territories.id, territory.id));
    } else if (wasDemoOwned) {
      // A legacy demo seed owned this territory; hand it to the resolved
      // real owner instead of leaving stale demo ownership behind.
      await tx
        .update(territories)
        .set({
          ownerId: ownership.ownerId,
          ownerInfluence: ownership.ownerInfluence,
          capturedAt: null,
          updatedAt: now,
        })
        .where(eq(territories.id, territory.id));
    }
  }

  return {
    players: plan.totals.players,
    completions: plan.totals.completions,
    influences: plan.totals.influences,
    activities: plan.totals.activities,
    demoOwnedTerritories: plan.totals.demoOwnedTerritories,
    plan,
  };
}
