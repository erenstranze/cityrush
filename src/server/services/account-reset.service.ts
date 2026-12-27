import { eq, inArray } from "drizzle-orm";
import {
  activityEvents,
  getDb,
  missionCompletions,
  missionSessions,
  notifications,
  profiles,
  territories,
  territoryInfluences,
  type CityRushDb,
} from "@/db";
import {
  assertResettableRealAccount,
  type ResetTargetCandidate,
} from "@/lib/account-reset";
import { resolveTerritoryOwnership } from "@/lib/game-rules";

type ResetExecutor = Pick<
  CityRushDb,
  "select" | "insert" | "update" | "delete"
>;

export interface ResetTargetIdentifier {
  profileId?: string;
  username?: string;
}

export async function findResetTargetProfile(
  identifier: ResetTargetIdentifier,
  executor: ResetExecutor = getDb(),
): Promise<ResetTargetCandidate | null> {
  const predicate = identifier.profileId
    ? eq(profiles.id, identifier.profileId)
    : identifier.username
      ? eq(profiles.username, identifier.username)
      : null;

  if (!predicate) {
    throw new Error("Provide --profile-id or --username for the reset target.");
  }

  const [row] = await executor
    .select({
      id: profiles.id,
      username: profiles.username,
      displayName: profiles.displayName,
      isDemo: profiles.isDemo,
      authUserId: profiles.authUserId,
    })
    .from(profiles)
    .where(predicate)
    .limit(1);

  return row ?? null;
}

export interface ResetAccountProgressResult {
  target: {
    id: string;
    username: string;
    displayName: string;
  };
  deleted: {
    missionCompletions: number;
    missionSessions: number;
    territoryInfluences: number;
    activityEvents: number;
    notifications: number;
  };
  profileProgress: {
    xp: number;
    level: number;
  };
  territoriesReevaluated: Array<{
    slug: string;
    ownerId: string | null;
    ownerInfluence: number;
  }>;
}

/**
 * Resets one real player's mission progress while preserving their profile
 * identity (username, display name, avatar, bio). Every delete/update is scoped
 * by the target profile id; demo and other real profiles are left untouched.
 */
export async function resetRealAccountProgress(
  targetId: string,
  options: { now?: Date; executor?: ResetExecutor } = {},
): Promise<ResetAccountProgressResult> {
  const now = options.now ?? new Date();
  const db = getDb();

  const run = async (
    tx: ResetExecutor,
  ): Promise<ResetAccountProgressResult> => {
    const target = await findResetTargetProfile({ profileId: targetId }, tx);
    assertResettableRealAccount(target);

    const influencedTerritories = await tx
      .select({ territoryId: territoryInfluences.territoryId })
      .from(territoryInfluences)
      .where(eq(territoryInfluences.userId, targetId));
    const ownedTerritories = await tx
      .select({ territoryId: territories.id })
      .from(territories)
      .where(eq(territories.ownerId, targetId));

    const affectedTerritoryIds = [
      ...new Set([
        ...influencedTerritories.map((row) => row.territoryId),
        ...ownedTerritories.map((row) => row.territoryId),
      ]),
    ];

    const deletedSessions = await tx
      .delete(missionSessions)
      .where(eq(missionSessions.userId, targetId))
      .returning({ id: missionSessions.id });
    const deletedCompletions = await tx
      .delete(missionCompletions)
      .where(eq(missionCompletions.userId, targetId))
      .returning({ id: missionCompletions.id });
    const deletedInfluences = await tx
      .delete(territoryInfluences)
      .where(eq(territoryInfluences.userId, targetId))
      .returning({ id: territoryInfluences.id });
    const deletedActivity = await tx
      .delete(activityEvents)
      .where(eq(activityEvents.actorId, targetId))
      .returning({ id: activityEvents.id });
    const deletedNotifications = await tx
      .delete(notifications)
      .where(eq(notifications.userId, targetId))
      .returning({ id: notifications.id });

    await tx
      .update(profiles)
      .set({ xp: 0, level: 1, updatedAt: now })
      .where(eq(profiles.id, targetId));

    const territoriesReevaluated: ResetAccountProgressResult["territoriesReevaluated"] =
      [];

    if (affectedTerritoryIds.length > 0) {
      const affectedTerritories = await tx
        .select()
        .from(territories)
        .where(inArray(territories.id, affectedTerritoryIds));

      for (const territory of affectedTerritories) {
        const standings = await tx
          .select({
            userId: territoryInfluences.userId,
            influenceScore: territoryInfluences.influenceScore,
          })
          .from(territoryInfluences)
          .where(eq(territoryInfluences.territoryId, territory.id));

        const ownerResolution = resolveTerritoryOwnership({
          currentOwnerId: territory.ownerId,
          captureThreshold: territory.captureThreshold,
          standings,
        });

        const ownerChanged = ownerResolution.nextOwnerId !== territory.ownerId;
        const capturedAt = ownerChanged
          ? ownerResolution.nextOwnerId
            ? now
            : null
          : territory.capturedAt;

        if (
          ownerChanged ||
          ownerResolution.ownerInfluence !== territory.ownerInfluence
        ) {
          await tx
            .update(territories)
            .set({
              ownerId: ownerResolution.nextOwnerId,
              ownerInfluence: ownerResolution.ownerInfluence,
              capturedAt,
              updatedAt: now,
            })
            .where(eq(territories.id, territory.id));
        }

        territoriesReevaluated.push({
          slug: territory.slug,
          ownerId: ownerResolution.nextOwnerId,
          ownerInfluence: ownerResolution.ownerInfluence,
        });
      }
    }

    return {
      target: {
        id: target.id,
        username: target.username,
        displayName: target.displayName,
      },
      deleted: {
        missionCompletions: deletedCompletions.length,
        missionSessions: deletedSessions.length,
        territoryInfluences: deletedInfluences.length,
        activityEvents: deletedActivity.length,
        notifications: deletedNotifications.length,
      },
      profileProgress: { xp: 0, level: 1 },
      territoriesReevaluated,
    };
  };

  if (options.executor) {
    return run(options.executor);
  }

  return db.transaction((tx) => run(tx));
}
