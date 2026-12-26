import { and, desc, eq, lte, sql } from "drizzle-orm";
import {
  getDb,
  missionCompletions,
  missionSessions,
  missions,
  profiles,
  territories,
  territoryInfluences,
} from "@/db";
import { ACTIVE_CITY } from "@/lib/city-config";
import {
  CHECK_IN_MAX_ACCURACY_METERS,
  CHECK_IN_RADIUS_METERS,
  calculateLevelFromXp,
  calculateMissionRewards,
  canCompleteMission,
  evaluateCheckInLocation,
} from "@/lib/game-rules";
import {
  createActivityEvent,
  type DbExecutor,
} from "@/server/services/activity.service";
import { GameServiceError } from "@/server/services/errors";
import { createNotification } from "@/server/services/notification.service";
import { resolveTerritoryOwnerInTx } from "@/server/services/territory.service";

export interface ActiveMissionSessionSummary {
  id: string;
  status: "ACTIVE";
  startedAt: string;
  expiresAt: string;
}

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
  targetLat: number;
  targetLng: number;
  checkInRadiusMeters: number;
  activeSession: ActiveMissionSessionSummary | null;
}

export interface MissionSessionSummary {
  id: string;
  missionId: string;
  status: MissionSessionStatus;
  startedAt: string;
  expiresAt: string;
  completedAt: string | null;
}

export interface ActivePlayerSessionSummary extends ActiveMissionSessionSummary {
  missionId: string;
  missionTitle: string;
  missionSlug: string;
}

export interface MissionDetailForPlayer {
  mission: MissionWithStatus;
  latestSession: MissionSessionSummary | null;
  activeSession: ActivePlayerSessionSummary | null;
}

export interface ActiveGameplaySession {
  session: {
    id: string;
    missionId: string;
    territoryId: string;
    status: "ACTIVE";
    startedAt: string;
    expiresAt: string;
  };
  mission: {
    id: string;
    slug: string;
    title: string;
    description: string;
    category: "EXPLORE" | "CHECK_IN" | "TACTICAL";
    xpReward: number;
    influenceReward: number;
  };
  territory: {
    id: string;
    slug: string;
    name: string;
    district: string;
    centerLat: number;
    centerLng: number;
  };
  target: {
    latitude: number;
    longitude: number;
    radiusMeters: number;
  };
  maxAccuracyMeters: number;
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
      territoryCenterLat: territories.centerLat,
      territoryCenterLng: territories.centerLng,
    })
    .from(missions)
    .innerJoin(territories, eq(missions.territoryId, territories.id))
    .where(and(eq(missions.isActive, true), eq(territories.cityKey, ACTIVE_CITY.key)))
    .orderBy(territories.name, missions.xpReward);

  const completionsByMission = new Map<
    string,
    { count: number; latestAt: Date | null }
  >();
  const activeSessionByMission = new Map<
    string,
    ActiveMissionSessionSummary
  >();
  const now = new Date();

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

    const activeSessions = await executor
      .select({
        id: missionSessions.id,
        missionId: missionSessions.missionId,
        status: missionSessions.status,
        startedAt: missionSessions.startedAt,
        expiresAt: missionSessions.expiresAt,
      })
      .from(missionSessions)
      .where(
        and(
          eq(missionSessions.userId, profileId),
          eq(missionSessions.status, "ACTIVE"),
        ),
      );

    for (const session of activeSessions) {
      if (session.expiresAt.getTime() <= now.getTime()) continue;
      activeSessionByMission.set(session.missionId, {
        id: session.id,
        status: "ACTIVE",
        startedAt: session.startedAt.toISOString(),
        expiresAt: session.expiresAt.toISOString(),
      });
    }
  }

  return rows.map(
    ({
      mission,
      territorySlug,
      territoryName,
      territoryCenterLat,
      territoryCenterLng,
    }) => {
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
        targetLat: territoryCenterLat,
        targetLng: territoryCenterLng,
        checkInRadiusMeters: CHECK_IN_RADIUS_METERS,
        activeSession: activeSessionByMission.get(mission.id) ?? null,
      };
    },
  );
}

export const MISSION_SESSION_DURATION_MS = 30 * 60 * 1000;

export type MissionSessionStatus =
  | "ACTIVE"
  | "COMPLETED"
  | "CANCELLED"
  | "EXPIRED";

export interface StartMissionSessionResult {
  session: {
    id: string;
    missionId: string;
    territoryId: string;
    status: MissionSessionStatus;
    startedAt: string;
    expiresAt: string;
  };
  mission: {
    id: string;
    slug: string;
    title: string;
    description: string;
    category: "EXPLORE" | "CHECK_IN" | "TACTICAL";
    territoryId: string;
    territorySlug: string;
    territoryName: string;
    xpReward: number;
    influenceReward: number;
  };
  territory: {
    id: string;
    slug: string;
    name: string;
    district: string;
    centerLat: number;
    centerLng: number;
  };
  target: {
    latitude: number;
    longitude: number;
    radiusMeters: number;
  };
}

/**
 * Starts (or reuses) an ACTIVE mission session for a CHECK_IN mission.
 * Only one ACTIVE session may exist per profile; this is enforced by both
 * the service logic and the partial unique index in PostgreSQL.
 */
export async function startMissionSession(
  profileId: string,
  missionId: string,
): Promise<StartMissionSessionResult> {
  const db = getDb();
  const now = new Date();

  return db.transaction(async (tx) => {
    // Lock the player row to serialize concurrent start requests for the same user.
    const [player] = await tx
      .select()
      .from(profiles)
      .where(eq(profiles.id, profileId))
      .for("update")
      .limit(1);

    if (!player) {
      throw new GameServiceError(
        "PROFILE_NOT_FOUND",
        404,
        "Oyuncu profili bulunamadı.",
      );
    }

    const [mission] = await tx
      .select()
      .from(missions)
      .where(eq(missions.id, missionId))
      .limit(1);

    if (!mission) {
      throw new GameServiceError(
        "MISSION_NOT_FOUND",
        404,
        "Görev bulunamadı.",
      );
    }

    if (!mission.isActive) {
      throw new GameServiceError(
        "MISSION_INACTIVE",
        409,
        "Bu görev şu anda aktif değil.",
      );
    }

    if (mission.category !== "CHECK_IN") {
      throw new GameServiceError(
        "MISSION_NOT_CHECK_IN",
        400,
        "Bu görev türü check-in akışını desteklemiyor.",
      );
    }

    const [territory] = await tx
      .select()
      .from(territories)
      .where(eq(territories.id, mission.territoryId))
      .limit(1);

    if (!territory || territory.cityKey !== ACTIVE_CITY.key) {
      throw new GameServiceError(
        "TERRITORY_NOT_FOUND",
        404,
        "Görevin bağlı olduğu bölge aktif şehirde bulunamadı.",
      );
    }

    const [latestCompletion] = await tx
      .select({
        id: missionCompletions.id,
        completedAt: missionCompletions.completedAt,
      })
      .from(missionCompletions)
      .where(
        and(
          eq(missionCompletions.userId, profileId),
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

    const [existingActiveSession] = await tx
      .select()
      .from(missionSessions)
      .where(
        and(
          eq(missionSessions.userId, profileId),
          eq(missionSessions.status, "ACTIVE"),
        ),
      )
      .limit(1);

    let session: typeof missionSessions.$inferSelect | null =
      existingActiveSession ?? null;

    if (session) {
      const isExpired = session.expiresAt.getTime() <= now.getTime();

      if (isExpired) {
        await tx
          .update(missionSessions)
          .set({ status: "EXPIRED" })
          .where(eq(missionSessions.id, session.id));
        session = null;
      } else if (session.missionId !== mission.id) {
        await tx
          .update(missionSessions)
          .set({ status: "CANCELLED" })
          .where(eq(missionSessions.id, session.id));
        session = null;
      }
    }

    if (!session) {
      const [created] = await tx
        .insert(missionSessions)
        .values({
          userId: profileId,
          missionId: mission.id,
          territoryId: territory.id,
          status: "ACTIVE",
          startedAt: now,
          expiresAt: new Date(now.getTime() + MISSION_SESSION_DURATION_MS),
        })
        .returning();

      session = created;
    }

    return {
      session: {
        id: session.id,
        missionId: session.missionId,
        territoryId: session.territoryId,
        status: session.status,
        startedAt: session.startedAt.toISOString(),
        expiresAt: session.expiresAt.toISOString(),
      },
      mission: {
        id: mission.id,
        slug: mission.slug,
        title: mission.title,
        description: mission.description,
        category: mission.category,
        territoryId: territory.id,
        territorySlug: territory.slug,
        territoryName: territory.name,
        xpReward: mission.xpReward,
        influenceReward: mission.influenceReward,
      },
      territory: {
        id: territory.id,
        slug: territory.slug,
        name: territory.name,
        district: territory.district,
        centerLat: territory.centerLat,
        centerLng: territory.centerLng,
      },
      target: {
        latitude: territory.centerLat,
        longitude: territory.centerLng,
        radiusMeters: CHECK_IN_RADIUS_METERS,
      },
    };
  });
}

export async function getMissionDetailForPlayer(
  profileId: string,
  missionId: string,
): Promise<MissionDetailForPlayer | null> {
  const db = getDb();
  const now = new Date();

  await db
    .update(missionSessions)
    .set({ status: "EXPIRED" })
    .where(
      and(
        eq(missionSessions.userId, profileId),
        eq(missionSessions.status, "ACTIVE"),
        lte(missionSessions.expiresAt, now),
      ),
    );

  const missionsForPlayer = await getActiveMissionsForPlayer(profileId, db);
  const mission = missionsForPlayer.find((item) => item.id === missionId);
  if (!mission) return null;

  const [latestRow] = await db
    .select()
    .from(missionSessions)
    .where(
      and(
        eq(missionSessions.userId, profileId),
        eq(missionSessions.missionId, missionId),
      ),
    )
    .orderBy(desc(missionSessions.startedAt))
    .limit(1);

  let latestSession: MissionSessionSummary | null = latestRow
    ? {
        id: latestRow.id,
        missionId: latestRow.missionId,
        status: latestRow.status,
        startedAt: latestRow.startedAt.toISOString(),
        expiresAt: latestRow.expiresAt.toISOString(),
        completedAt: latestRow.completedAt?.toISOString() ?? null,
      }
    : null;

  if (
    latestSession?.status === "ACTIVE" &&
    new Date(latestSession.expiresAt).getTime() <= now.getTime()
  ) {
    await db
      .update(missionSessions)
      .set({ status: "EXPIRED" })
      .where(eq(missionSessions.id, latestSession.id));
    latestSession = { ...latestSession, status: "EXPIRED" };
  }

  const activeMission = missionsForPlayer.find((item) => item.activeSession);
  const activeSession: ActivePlayerSessionSummary | null =
    activeMission?.activeSession
      ? {
          ...activeMission.activeSession,
          missionId: activeMission.id,
          missionTitle: activeMission.title,
          missionSlug: activeMission.slug,
        }
      : null;

  return { mission, latestSession, activeSession };
}

/**
 * Returns the player's single active CHECK_IN gameplay session with server-owned
 * target coordinates. Expired ACTIVE rows are normalized to EXPIRED first.
 */
export async function getActiveGameplaySessionForPlayer(
  profileId: string,
): Promise<ActiveGameplaySession | null> {
  const db = getDb();
  const now = new Date();

  await db
    .update(missionSessions)
    .set({ status: "EXPIRED" })
    .where(
      and(
        eq(missionSessions.userId, profileId),
        eq(missionSessions.status, "ACTIVE"),
        lte(missionSessions.expiresAt, now),
      ),
    );

  const [row] = await db
    .select({
      session: missionSessions,
      mission: missions,
      territory: territories,
    })
    .from(missionSessions)
    .innerJoin(missions, eq(missionSessions.missionId, missions.id))
    .innerJoin(territories, eq(missionSessions.territoryId, territories.id))
    .where(
      and(
        eq(missionSessions.userId, profileId),
        eq(missionSessions.status, "ACTIVE"),
        eq(missions.isActive, true),
        eq(missions.category, "CHECK_IN"),
        eq(territories.cityKey, ACTIVE_CITY.key),
      ),
    )
    .orderBy(desc(missionSessions.startedAt))
    .limit(1);

  if (!row) return null;

  const { session, mission, territory } = row;
  return {
    session: {
      id: session.id,
      missionId: session.missionId,
      territoryId: session.territoryId,
      status: "ACTIVE",
      startedAt: session.startedAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
    },
    mission: {
      id: mission.id,
      slug: mission.slug,
      title: mission.title,
      description: mission.description,
      category: mission.category,
      xpReward: mission.xpReward,
      influenceReward: mission.influenceReward,
    },
    territory: {
      id: territory.id,
      slug: territory.slug,
      name: territory.name,
      district: territory.district,
      centerLat: territory.centerLat,
      centerLng: territory.centerLng,
    },
    target: {
      latitude: territory.centerLat,
      longitude: territory.centerLng,
      radiusMeters: CHECK_IN_RADIUS_METERS,
    },
    maxAccuracyMeters: CHECK_IN_MAX_ACCURACY_METERS,
  };
}

export interface CompleteMissionInput {
  authUserId: string;
  missionId: string;
  territoryId?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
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
  session?: {
    id: string;
    status: "COMPLETED";
    completedAt: string;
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
    // 1. Resolve the mission first. CHECK_IN GPS payloads intentionally omit
    // territoryId: the server derives the territory from the mission/session.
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

    if (mission.category !== "CHECK_IN" && !input.territoryId) {
      throw new GameServiceError(
        "INVALID_REQUEST",
        400,
        "Bu görev için bölge bilgisi gerekli.",
      );
    }

    const territoryId = input.territoryId ?? mission.territoryId;

    // 2. Lock territory row first (canonical lock order: territory -> profile)
    const [territory] = await tx
      .select()
      .from(territories)
      .where(and(eq(territories.id, territoryId), eq(territories.cityKey, ACTIVE_CITY.key)))
      .for("update")
      .limit(1);

    if (!territory) {
      throw new GameServiceError(
        "TERRITORY_NOT_FOUND",
        404,
        "Seçilen bölge bulunamadı.",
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

    // 4b. CHECK_IN missions require an ACTIVE session and server-side GPS validation.
    let checkInSession: {
      id: string;
      latitude: number;
      longitude: number;
      accuracyMeters: number;
      distanceMeters: number;
    } | null = null;

    if (mission.category === "CHECK_IN") {
      const [activeSession] = await tx
        .select()
        .from(missionSessions)
        .where(
          and(
            eq(missionSessions.userId, player.id),
            eq(missionSessions.status, "ACTIVE"),
          ),
        )
        .for("update")
        .limit(1);

      if (!activeSession) {
        const [latestSession] = await tx
          .select({
            status: missionSessions.status,
            missionId: missionSessions.missionId,
          })
          .from(missionSessions)
          .where(
            and(
              eq(missionSessions.userId, player.id),
              eq(missionSessions.missionId, mission.id),
            ),
          )
          .orderBy(desc(missionSessions.startedAt))
          .limit(1);

        if (latestSession?.status === "CANCELLED") {
          throw new GameServiceError(
            "MISSION_SESSION_CANCELLED",
            409,
            "Bu görev oturumu başka bir göreve geçildiği için iptal edildi.",
          );
        }
        if (latestSession?.status === "EXPIRED") {
          throw new GameServiceError(
            "MISSION_SESSION_EXPIRED",
            409,
            "Görev oturumunun süresi doldu. Yeni bir oturum başlat.",
          );
        }
        if (latestSession?.status === "COMPLETED") {
          throw new GameServiceError(
            "MISSION_SESSION_COMPLETED",
            409,
            "Bu görev oturumu zaten tamamlandı.",
          );
        }
        throw new GameServiceError(
          "MISSION_SESSION_REQUIRED",
          409,
          "Bu görevi doğrulamak için önce bir oturum başlat.",
        );
      }

      if (
        activeSession.missionId !== mission.id ||
        activeSession.territoryId !== mission.territoryId
      ) {
        throw new GameServiceError(
          "MISSION_SESSION_CANCELLED",
          409,
          "Bu görev oturumu başka bir göreve geçildiği için iptal edildi.",
        );
      }

      if (activeSession.expiresAt.getTime() <= now.getTime()) {
        // Throwing rolls back this transaction, so expiry normalization is
        // handled outside by getActiveGameplaySessionForPlayer/startMissionSession.
        throw new GameServiceError(
          "MISSION_SESSION_EXPIRED",
          409,
          "Görev oturumunun süresi doldu. Yeni bir oturum başlat.",
        );
      }

      const { latitude, longitude, accuracy } = input;
      if (
        latitude === undefined ||
        longitude === undefined ||
        accuracy === undefined
      ) {
        throw new GameServiceError(
          "LOCATION_REQUIRED",
          422,
          "Görevi doğrulamak için konum bilgisi gerekli.",
        );
      }

      const location = evaluateCheckInLocation({
        targetLatitude: territory.centerLat,
        targetLongitude: territory.centerLng,
        playerLatitude: latitude,
        playerLongitude: longitude,
        accuracyMeters: accuracy,
      });

      if (!location.valid) {
        throw new GameServiceError(location.code, 422, location.message);
      }

      if (!location.inRange) {
        const remainingToRadius = Math.ceil(
          location.distanceMeters - location.radiusMeters,
        );
        throw new GameServiceError(
          "OUT_OF_RANGE",
          422,
          `Hedefe ${remainingToRadius} m daha yaklaşman gerekiyor.`,
          {
            distanceMeters: Number(location.distanceMeters.toFixed(2)),
            radiusMeters: location.radiusMeters,
          },
        );
      }

      checkInSession = {
        id: activeSession.id,
        latitude,
        longitude,
        accuracyMeters: accuracy,
        distanceMeters: location.distanceMeters,
      };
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

    if (checkInSession) {
      await tx
        .update(missionSessions)
        .set({
          status: "COMPLETED",
          completedAt: now,
          lastLatitude: checkInSession.latitude,
          lastLongitude: checkInSession.longitude,
          lastAccuracyMeters: checkInSession.accuracyMeters,
          lastLocationAt: now,
        })
        .where(eq(missionSessions.id, checkInSession.id));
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
      ...(checkInSession
        ? {
            session: {
              id: checkInSession.id,
              status: "COMPLETED" as const,
              completedAt: now.toISOString(),
            },
          }
        : {}),
    };
  });
}
