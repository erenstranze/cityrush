import { and, desc, eq, sql } from "drizzle-orm";
import {
  getDb,
  missionCompletions,
  missions,
  profiles,
  territories,
  territoryInfluences,
} from "@/db";
import { ACTIVE_CITY } from "@/lib/city-config";
import {
  calculateLevelFromXp,
  calculateMissionRewards,
  canCompleteMission,
} from "@/lib/game-rules";
import {
  createActivityEvent,
  type DbExecutor,
} from "@/server/services/activity.service";
import { GameServiceError } from "@/server/services/errors";
import { createNotification } from "@/server/services/notification.service";
import { resolveTerritoryOwnerInTx } from "@/server/services/territory.service";

export interface MissionWithStatus {
  id: string;
  slug: string;
  territoryId: string;
  territorySlug: string;
  territoryName: string;
  title: string;
  description: string;
  category: "EXPLORE" | "CHECK_IN" | "TACTICAL";
  xpReward: number;
  influenceReward: number;
  isRepeatable: boolean;
  cooldownMinutes: number | null;
  completedCount: number;
  lastCompletedAt: string | null;
  canComplete: boolean;
  blockedReason: string | null;
  nextAvailableAt: string | null;
}

export async function getMissionById(
  missionId: string,
  executor: DbExecutor = getDb(),
) {
  const [mission] = await executor
    .select()
    .from(missions)
    .where(eq(missions.id, missionId))
    .limit(1);

  return mission ?? null;
}

export async function getActiveMissionsForPlayer(
  profileId?: string,
  executor: DbExecutor = getDb(),
): Promise<MissionWithStatus[]> {
  const rows = await executor
    .select({
      mission: missions,
      territorySlug: territories.slug,
      territoryName: territories.name,
    })
    .from(missions)
    .innerJoin(territories, eq(missions.territoryId, territories.id))
    .where(and(eq(missions.isActive, true), eq(territories.cityKey, ACTIVE_CITY.key)))
    .orderBy(territories.name, missions.xpReward);

  const completionsByMission = new Map<
    string,
    { count: number; latestAt: Date | null }
  >();

  if (profileId) {
    const completions = await executor
      .select({
        missionId: missionCompletions.missionId,
        completedAt: missionCompletions.completedAt,
      })
      .from(missionCompletions)
      .where(eq(missionCompletions.userId, profileId))
      .orderBy(desc(missionCompletions.completedAt));

    for (const row of completions) {
      const existing = completionsByMission.get(row.missionId);
      if (!existing) {
        completionsByMission.set(row.missionId, {
          count: 1,
          latestAt: row.completedAt,
        });
      } else {
        existing.count += 1;
      }
    }
  }

  const now = new Date();

  return rows.map(({ mission, territorySlug, territoryName }) => {
    const history = completionsByMission.get(mission.id);
    const eligibility = canCompleteMission({
      isActive: mission.isActive,
      isRepeatable: mission.isRepeatable,
      cooldownMinutes: mission.cooldownMinutes,
      lastCompletedAt: history?.latestAt ?? null,
      now,
    });

    return {
      id: mission.id,
      slug: mission.slug,
      territoryId: mission.territoryId,
      territorySlug,
      territoryName,
      title: mission.title,
      description: mission.description,
      category: mission.category,
      xpReward: mission.xpReward,
      influenceReward: mission.influenceReward,
      isRepeatable: mission.isRepeatable,
      cooldownMinutes: mission.cooldownMinutes,
      completedCount: history?.count ?? 0,
      lastCompletedAt: history?.latestAt?.toISOString() ?? null,
      canComplete: eligibility.allowed,
      blockedReason: eligibility.allowed ? null : eligibility.message,
      nextAvailableAt:
        !eligibility.allowed && eligibility.nextAvailableAt
          ? eligibility.nextAvailableAt.toISOString()
          : null,
    };
  });
}

export interface CompleteMissionInput {
  authUserId: string;
  missionId: string;
  territoryId: string;
}

export interface CompleteMissionResult {
  success: true;
  mission: {
    id: string;
    title: string;
  };
  rewards: {
    xp: number;
    influence: number;
  };
  player: {
    xp: number;
    level: number;
    previousLevel: number;
    leveledUp: boolean;
  };
  territory: {
    id: string;
    slug: string;
    name: string;
    ownerId: string | null;
    ownerInfluence: number;
    playerInfluence: number;
    ownerChanged: boolean;
  };
}

/**
 * Executes a mission completion inside a single atomic PostgreSQL transaction.
 * Locks target territory -> player profile in canonical order (`FOR UPDATE`) to prevent
 * double-submit races and concurrent territory ownership anomalies without deadlocks.
 */
export async function completeMission(
  input: CompleteMissionInput,
): Promise<CompleteMissionResult> {
  const db = getDb();
  const now = new Date();

  return db.transaction(async (tx) => {
    // 1. Lock territory row first (canonical lock order: territory -> profile)
    const [territory] = await tx
      .select()
      .from(territories)
      .where(and(eq(territories.id, input.territoryId), eq(territories.cityKey, ACTIVE_CITY.key)))
      .for("update")
      .limit(1);

    if (!territory) {
      throw new GameServiceError(
        "TERRITORY_NOT_FOUND",
        404,
        "Seçilen bölge bulunamadı.",
      );
    }

    // 2. Validate mission existence, territory ownership match, and active flag
    const [mission] = await tx
      .select()
      .from(missions)
      .where(eq(missions.id, input.missionId))
      .limit(1);

    if (!mission) {
      throw new GameServiceError(
        "MISSION_NOT_FOUND",
        404,
        "Görev bulunamadı.",
      );
    }

    if (mission.territoryId !== territory.id) {
      throw new GameServiceError(
        "MISSION_TERRITORY_MISMATCH",
        400,
        "Bu görev seçilen bölgeye ait değil.",
      );
    }

    if (!mission.isActive) {
      throw new GameServiceError(
        "MISSION_INACTIVE",
        409,
        "Bu görev şu anda aktif değil.",
      );
    }

    // 3. Lock player profile row (`FOR UPDATE`) to serialize concurrent submits by the same user
    const [player] = await tx
      .select()
      .from(profiles)
      .where(eq(profiles.authUserId, input.authUserId))
      .for("update")
      .limit(1);

    if (!player) {
      throw new GameServiceError(
        "PROFILE_NOT_FOUND",
        404,
        "Oyuncu profili bulunamadı.",
      );
    }

    // 4. Enforce one-shot / cooldown eligibility
    const [latestCompletion] = await tx
      .select({
        id: missionCompletions.id,
        completedAt: missionCompletions.completedAt,
      })
      .from(missionCompletions)
      .where(
        and(
          eq(missionCompletions.userId, player.id),
          eq(missionCompletions.missionId, mission.id),
        ),
      )
      .orderBy(desc(missionCompletions.completedAt))
      .limit(1);

    const eligibility = canCompleteMission({
      isActive: mission.isActive,
      isRepeatable: mission.isRepeatable,
      cooldownMinutes: mission.cooldownMinutes,
      lastCompletedAt: latestCompletion?.completedAt ?? null,
      now,
    });

    if (!eligibility.allowed) {
      throw new GameServiceError(
        eligibility.code,
        409,
        eligibility.message,
        eligibility.nextAvailableAt
          ? { nextAvailableAt: eligibility.nextAvailableAt.toISOString() }
          : undefined,
      );
    }

    // 5. Server-authoritative reward calculation
    const rewards = calculateMissionRewards({
      xpReward: mission.xpReward,
      influenceReward: mission.influenceReward,
    });

    // 6. Insert completion record
    await tx.insert(missionCompletions).values({
      userId: player.id,
      missionId: mission.id,
      earnedXp: rewards.xp,
      earnedInfluence: rewards.influence,
      completedAt: now,
    });

    // 7. Update XP and check Level Up
    const nextXp = Math.max(0, player.xp + rewards.xp);
    const previousLevel = player.level;
    const nextLevel = Math.max(previousLevel, calculateLevelFromXp(nextXp));
    const leveledUp = nextLevel > previousLevel;

    await tx
      .update(profiles)
      .set({
        xp: nextXp,
        level: nextLevel,
        updatedAt: now,
      })
      .where(eq(profiles.id, player.id));

    // 8. Atomic upsert for territory_influences
    const [influenceRow] = await tx
      .insert(territoryInfluences)
      .values({
        territoryId: territory.id,
        userId: player.id,
        influenceScore: rewards.influence,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [territoryInfluences.territoryId, territoryInfluences.userId],
        set: {
          influenceScore: sql`${territoryInfluences.influenceScore} + ${rewards.influence}`,
          updatedAt: now,
        },
      })
      .returning({
        influenceScore: territoryInfluences.influenceScore,
      });

    const playerInfluence = Math.max(0, influenceRow?.influenceScore ?? 0);

    // 9. Resolve territory ownership + emit capture events/notifications if changed
    const { resolution } = await resolveTerritoryOwnerInTx(tx, {
      territory,
      actorDisplayName: player.displayName,
      actorNewInfluence: playerInfluence,
      now,
    });

    // 10. Emit MISSION_COMPLETED activity event
    await createActivityEvent(tx, {
      actorId: player.id,
      territoryId: territory.id,
      missionId: mission.id,
      type: "MISSION_COMPLETED",
      metadata: {
        missionTitle: mission.title,
        territoryName: territory.name,
        territorySlug: territory.slug,
        earnedXp: rewards.xp,
        earnedInfluence: rewards.influence,
        playerInfluence,
      },
    });

    // 11. Emit LEVEL_UP event + notification if player leveled up
    if (leveledUp) {
      await createActivityEvent(tx, {
        actorId: player.id,
        territoryId: territory.id,
        type: "LEVEL_UP",
        metadata: {
          previousLevel,
          newLevel: nextLevel,
          xp: nextXp,
        },
      });

      await createNotification(tx, {
        userId: player.id,
        type: "LEVEL_UP",
        title: `Seviye ${nextLevel}'e Ulaştın`,
        message: `${mission.title} görevinden kazandığın ${rewards.xp} XP ile Level ${nextLevel} oldun.`,
        territorySlug: territory.slug,
      });
    }

    return {
      success: true,
      mission: {
        id: mission.id,
        title: mission.title,
      },
      rewards,
      player: {
        xp: nextXp,
        level: nextLevel,
        previousLevel,
        leveledUp,
      },
      territory: {
        id: territory.id,
        slug: territory.slug,
        name: territory.name,
        ownerId: resolution.nextOwnerId,
        ownerInfluence: resolution.ownerInfluence,
        playerInfluence,
        ownerChanged: resolution.ownershipChanged,
      },
    };
  });
}
