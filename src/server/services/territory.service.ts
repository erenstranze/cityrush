import { and, desc, eq } from "drizzle-orm";
import {
  activityEvents,
  getDb,
  missionCompletions,
  missionSessions,
  missions,
  profiles,
  territories,
  territoryInfluences,
} from "@/db";
import type { TerritoryOwnershipState } from "@/lib/design-tokens";
import { ACTIVE_CITY } from "@/lib/city-config";
import {
  canCompleteMission,
  resolveTerritoryOwnership,
  type OwnershipResolutionResult,
} from "@/lib/game-rules";
import { resolveOwnershipStateForViewer } from "@/lib/h3";
import {
  createActivityEvent,
  type DbExecutor,
} from "@/server/services/activity.service";
import { createNotification } from "@/server/services/notification.service";
import type {
  ActivityType,
  MissionCategory,
  TerritoryDifficulty,
} from "@/types/game";

export interface TerritoryListItem {
  id: string;
  slug: string;
  name: string;
  district: string;
  description: string;
  difficulty: TerritoryDifficulty;
  h3Resolution: number;
  h3Indexes: string[];
  centerLat: number;
  centerLng: number;
  ownerId: string | null;
  ownerName: string | null;
  ownerUsername: string | null;
  ownerAvatarColor: string | null;
  ownerInfluence: number;
  captureThreshold: number;
  ownershipState: TerritoryOwnershipState;
  capturedAt: string | null;
}

export interface TerritoryInfluenceEntry {
  userId: string;
  username: string;
  displayName: string;
  avatarColor: string;
  influenceScore: number;
  rank: number;
  isViewer: boolean;
}

export interface TerritoryMissionItem {
  id: string;
  slug: string;
  territoryId: string;
  title: string;
  description: string;
  category: MissionCategory;
  xpReward: number;
  influenceReward: number;
  isRepeatable: boolean;
  cooldownMinutes: number | null;
  completedCount: number;
  lastCompletedAt: string | null;
  canComplete: boolean;
  blockedReason: string | null;
  nextAvailableAt: string | null;
  activeSession: {
    id: string;
    status: "ACTIVE";
    startedAt: string;
    expiresAt: string;
  } | null;
}

export interface TerritoryRecentActivity {
  id: string;
  type: ActivityType;
  metadata: Record<string, unknown>;
  createdAt: string;
  actorName: string;
  username: string;
  missionTitle: string | null;
}

export interface TerritoryDetail {
  id: string;
  slug: string;
  name: string;
  district: string;
  description: string;
  difficulty: TerritoryDifficulty;
  h3Resolution: number;
  h3Indexes: string[];
  centerLat: number;
  centerLng: number;
  captureThreshold: number;
  ownershipState: TerritoryOwnershipState;
  capturedAt: string | null;
  owner: {
    id: string;
    username: string;
    displayName: string;
    avatarColor: string;
    influence: number;
  } | null;
  viewerStatus: {
    influenceScore: number;
    rank: number | null;
    meetsThreshold: boolean;
    isLeading: boolean;
    isOwner: boolean;
    progressPct: number;
    controlLabel: string;
  };
  influences: TerritoryInfluenceEntry[];
  missions: TerritoryMissionItem[];
  recentActivity: TerritoryRecentActivity[];
}

export async function getTerritoryById(
  territoryId: string,
  executor: DbExecutor = getDb(),
) {
  const [territory] = await executor
    .select()
    .from(territories)
    .where(and(eq(territories.id, territoryId), eq(territories.cityKey, ACTIVE_CITY.key)))
    .limit(1);

  return territory ?? null;
}

export async function getAllTerritoriesWithOwners(
  executor: DbExecutor = getDb(),
) {
  return executor
    .select({
      territory: territories,
      owner: {
        id: profiles.id,
        username: profiles.username,
        displayName: profiles.displayName,
        avatarColor: profiles.avatarColor,
      },
    })
    .from(territories)
    .leftJoin(profiles, eq(territories.ownerId, profiles.id))
    .where(eq(territories.cityKey, ACTIVE_CITY.key));
}

export async function getTerritoriesListForViewer(
  viewerProfileId: string,
  executor: DbExecutor = getDb(),
): Promise<TerritoryListItem[]> {
  const rows = await executor
    .select({
      territory: territories,
      owner: {
        id: profiles.id,
        username: profiles.username,
        displayName: profiles.displayName,
        avatarColor: profiles.avatarColor,
      },
    })
    .from(territories)
    .leftJoin(profiles, eq(territories.ownerId, profiles.id))
    .where(eq(territories.cityKey, ACTIVE_CITY.key))
    .orderBy(territories.name);

  return rows.map(({ territory, owner }) => ({
    id: territory.id,
    slug: territory.slug,
    name: territory.name,
    district: territory.district,
    description: territory.description,
    difficulty: territory.difficulty,
    h3Resolution: territory.h3Resolution,
    h3Indexes: territory.h3Indexes,
    centerLat: territory.centerLat,
    centerLng: territory.centerLng,
    ownerId: territory.ownerId,
    ownerName: owner?.displayName ?? null,
    ownerUsername: owner?.username ?? null,
    ownerAvatarColor: owner?.avatarColor ?? null,
    ownerInfluence: territory.ownerInfluence,
    captureThreshold: territory.captureThreshold,
    ownershipState: resolveOwnershipStateForViewer(
      territory.ownerId,
      viewerProfileId,
    ),
    capturedAt: territory.capturedAt?.toISOString() ?? null,
  }));
}

export async function getTerritoryInfluences(
  territoryId: string,
  executor: DbExecutor = getDb(),
) {
  return executor
    .select({
      userId: territoryInfluences.userId,
      influenceScore: territoryInfluences.influenceScore,
      updatedAt: territoryInfluences.updatedAt,
      username: profiles.username,
      displayName: profiles.displayName,
      avatarColor: profiles.avatarColor,
    })
    .from(territoryInfluences)
    .innerJoin(profiles, eq(territoryInfluences.userId, profiles.id))
    .where(eq(territoryInfluences.territoryId, territoryId))
    .orderBy(desc(territoryInfluences.influenceScore));
}

export async function getTerritoryDetailBySlug(
  slug: string,
  viewerProfileId: string,
  executor: DbExecutor = getDb(),
): Promise<TerritoryDetail | null> {
  const [row] = await executor
    .select({
      territory: territories,
      owner: {
        id: profiles.id,
        username: profiles.username,
        displayName: profiles.displayName,
        avatarColor: profiles.avatarColor,
      },
    })
    .from(territories)
    .leftJoin(profiles, eq(territories.ownerId, profiles.id))
    .where(and(eq(territories.slug, slug), eq(territories.cityKey, ACTIVE_CITY.key)))
    .limit(1);

  if (!row) {
    return null;
  }

  const { territory, owner } = row;
  const rawInfluences = await getTerritoryInfluences(territory.id, executor);

  const influences: TerritoryInfluenceEntry[] = rawInfluences.map(
    (entry, index) => ({
      userId: entry.userId,
      username: entry.username,
      displayName: entry.displayName,
      avatarColor: entry.avatarColor,
      influenceScore: entry.influenceScore,
      rank: index + 1,
      isViewer: entry.userId === viewerProfileId,
    }),
  );

  const viewerEntry = influences.find((entry) => entry.isViewer);
  const viewerScore = viewerEntry?.influenceScore ?? 0;
  const viewerRank = viewerEntry?.rank ?? null;
  const meetsThreshold = viewerScore >= territory.captureThreshold;
  const isOwner = territory.ownerId === viewerProfileId;
  const isLeading = isOwner || (viewerRank === 1 && meetsThreshold);

  const progressPct = Math.min(
    100,
    Math.round(
      (viewerScore / Math.max(1, territory.captureThreshold)) * 100,
    ),
  );

  let controlLabel = "In progress";
  if (isOwner) {
    controlLabel = "Controlled by you";
  } else if (isLeading) {
    controlLabel = "Leading";
  } else if (meetsThreshold) {
    controlLabel = "Threshold met · Rival ahead";
  } else if (!territory.ownerId && viewerScore === 0) {
    controlLabel = "Unclaimed";
  }

  const territoryMissions = await executor
    .select()
    .from(missions)
    .where(
      and(
        eq(missions.territoryId, territory.id),
        eq(missions.isActive, true),
      ),
    )
    .orderBy(missions.xpReward);

  const completions = await executor
    .select({
      missionId: missionCompletions.missionId,
      completedAt: missionCompletions.completedAt,
    })
    .from(missionCompletions)
    .where(eq(missionCompletions.userId, viewerProfileId))
    .orderBy(desc(missionCompletions.completedAt));

  const completionByMission = new Map<
    string,
    { count: number; latestAt: Date | null }
  >();
  for (const c of completions) {
    const existing = completionByMission.get(c.missionId);
    if (!existing) {
      completionByMission.set(c.missionId, {
        count: 1,
        latestAt: c.completedAt,
      });
    } else {
      existing.count += 1;
    }
  }

  const now = new Date();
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
        eq(missionSessions.userId, viewerProfileId),
        eq(missionSessions.status, "ACTIVE"),
      ),
    );

  const activeSessionByMission = new Map<
    string,
    NonNullable<TerritoryMissionItem["activeSession"]>
  >();
  for (const session of activeSessions) {
    if (session.expiresAt.getTime() <= now.getTime()) continue;
    activeSessionByMission.set(session.missionId, {
      id: session.id,
      status: "ACTIVE",
      startedAt: session.startedAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
    });
  }

  const mappedMissions: TerritoryMissionItem[] = territoryMissions.map((m) => {
    const history = completionByMission.get(m.id);
    const eligibility = canCompleteMission({
      isActive: m.isActive,
      isRepeatable: m.isRepeatable,
      cooldownMinutes: m.cooldownMinutes,
      lastCompletedAt: history?.latestAt ?? null,
      now,
    });

    return {
      id: m.id,
      slug: m.slug,
      territoryId: m.territoryId,
      title: m.title,
      description: m.description,
      category: m.category,
      xpReward: m.xpReward,
      influenceReward: m.influenceReward,
      isRepeatable: m.isRepeatable,
      cooldownMinutes: m.cooldownMinutes,
      completedCount: history?.count ?? 0,
      lastCompletedAt: history?.latestAt?.toISOString() ?? null,
      canComplete: eligibility.allowed,
      blockedReason: eligibility.allowed ? null : eligibility.message,
      nextAvailableAt:
        !eligibility.allowed && eligibility.nextAvailableAt
          ? eligibility.nextAvailableAt.toISOString()
          : null,
      activeSession: activeSessionByMission.get(m.id) ?? null,
    };
  });

  const recentActivityRows = await executor
    .select({
      id: activityEvents.id,
      type: activityEvents.type,
      metadata: activityEvents.metadata,
      createdAt: activityEvents.createdAt,
      actorName: profiles.displayName,
      username: profiles.username,
      missionTitle: missions.title,
    })
    .from(activityEvents)
    .innerJoin(profiles, eq(activityEvents.actorId, profiles.id))
    .leftJoin(missions, eq(activityEvents.missionId, missions.id))
    .where(eq(activityEvents.territoryId, territory.id))
    .orderBy(desc(activityEvents.createdAt), desc(activityEvents.id))
    .limit(5);

  const recentActivity: TerritoryRecentActivity[] = recentActivityRows.map(
    (event) => ({
      id: event.id,
      type: event.type,
      metadata: event.metadata,
      createdAt: event.createdAt.toISOString(),
      actorName: event.actorName,
      username: event.username,
      missionTitle: event.missionTitle,
    }),
  );

  return {
    id: territory.id,
    slug: territory.slug,
    name: territory.name,
    district: territory.district,
    description: territory.description,
    difficulty: territory.difficulty,
    h3Resolution: territory.h3Resolution,
    h3Indexes: territory.h3Indexes,
    centerLat: territory.centerLat,
    centerLng: territory.centerLng,
    captureThreshold: territory.captureThreshold,
    ownershipState: resolveOwnershipStateForViewer(
      territory.ownerId,
      viewerProfileId,
    ),
    capturedAt: territory.capturedAt?.toISOString() ?? null,
    owner: owner
      ? {
          id: owner.id,
          username: owner.username,
          displayName: owner.displayName,
          avatarColor: owner.avatarColor,
          influence: territory.ownerInfluence,
        }
      : null,
    viewerStatus: {
      influenceScore: viewerScore,
      rank: viewerRank,
      meetsThreshold,
      isLeading,
      isOwner,
      progressPct,
      controlLabel,
    },
    influences,
    missions: mappedMissions,
    recentActivity,
  };
}

export interface ResolveTerritoryOwnerParams {
  territory: typeof territories.$inferSelect;
  actorDisplayName: string;
  actorNewInfluence: number;
  now?: Date;
}

export interface TerritoryResolutionOutcome {
  resolution: OwnershipResolutionResult;
  capturedAt: Date | null;
}

/**
 * Resolves territory ownership inside an active transaction, updates `territories`,
 * and emits `TERRITORY_CAPTURED` activity + `TERRITORY_LOST`/`TERRITORY_CAPTURED` notifications.
 */
export async function resolveTerritoryOwnerInTx(
  tx: DbExecutor,
  params: ResolveTerritoryOwnerParams,
): Promise<TerritoryResolutionOutcome> {
  const { territory, actorDisplayName, actorNewInfluence } = params;
  const now = params.now ?? new Date();

  const standings = await tx
    .select({
      userId: territoryInfluences.userId,
      influenceScore: territoryInfluences.influenceScore,
    })
    .from(territoryInfluences)
    .where(eq(territoryInfluences.territoryId, territory.id))
    .orderBy(desc(territoryInfluences.influenceScore));

  const resolution = resolveTerritoryOwnership({
    currentOwnerId: territory.ownerId,
    captureThreshold: territory.captureThreshold,
    standings,
  });

  const previousOwnerId = resolution.previousOwnerId;
  const nextOwnerId = resolution.nextOwnerId;
  const previousOwnerInfluence = territory.ownerInfluence;
  const capturedAt = resolution.ownershipChanged
    ? nextOwnerId
      ? now
      : null
    : territory.capturedAt;

  const needsTerritoryUpdate =
    resolution.ownershipChanged ||
    territory.ownerInfluence !== resolution.ownerInfluence;

  if (needsTerritoryUpdate) {
    await tx
      .update(territories)
      .set({
        ownerId: nextOwnerId,
        ownerInfluence: resolution.ownerInfluence,
        capturedAt,
        updatedAt: now,
      })
      .where(eq(territories.id, territory.id));
  }

  if (resolution.ownershipChanged && nextOwnerId) {
    await createActivityEvent(tx, {
      actorId: nextOwnerId,
      territoryId: territory.id,
      type: "TERRITORY_CAPTURED",
      metadata: {
        previousOwnerId,
        newOwnerId: nextOwnerId,
        previousInfluence: previousOwnerInfluence,
        newInfluence: resolution.ownerInfluence,
        actorInfluence: actorNewInfluence,
        territoryName: territory.name,
        territorySlug: territory.slug,
      },
    });

    await createNotification(tx, {
      userId: nextOwnerId,
      type: "TERRITORY_CAPTURED",
      title: `${territory.name} Ele Geçirildi`,
      message: `${territory.name} bölgesinde ${resolution.ownerInfluence} etki puanı ile kontrolü ele geçirdin.`,
      territorySlug: territory.slug,
    });

    if (previousOwnerId && previousOwnerId !== nextOwnerId) {
      await createNotification(tx, {
        userId: previousOwnerId,
        type: "TERRITORY_LOST",
        title: `${territory.name} Kontrolü Kaybedildi`,
        message: `${actorDisplayName}, ${territory.name} bölgesinde ${resolution.ownerInfluence} etki puanına ulaşarak liderliği devraldı.`,
        territorySlug: territory.slug,
      });
    }
  }

  return {
    resolution,
    capturedAt,
  };
}
