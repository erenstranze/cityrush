/**
 * Pure domain rules for CityRush progression & territory control.
 * Kept framework- and database-free for deterministic unit testing.
 */

export const XP_PER_LEVEL_BASE = 250;

/**
 * Calculates player level from cumulative XP.
 * Level 1: 0 - 249 XP
 * Level 2: 250 - 599 XP
 * Progressive curve so early presentation level-ups feel crisp while higher levels scale.
 */
export function calculateLevelFromXp(xp: number): number {
  const safeXp = Math.max(0, Math.floor(xp));
  let level = 1;
  let threshold = XP_PER_LEVEL_BASE;
  let step = XP_PER_LEVEL_BASE;

  while (safeXp >= threshold) {
    level += 1;
    step += 100;
    threshold += step;
  }

  return level;
}

export function getXpRangeForLevel(level: number): {
  currentLevelFloorXp: number;
  nextLevelTargetXp: number;
} {
  const safeLevel = Math.max(1, Math.floor(level));
  let currentFloor = 0;
  let step = XP_PER_LEVEL_BASE;

  for (let lvl = 1; lvl < safeLevel; lvl++) {
    currentFloor += step;
    step += 100;
  }

  return {
    currentLevelFloorXp: currentFloor,
    nextLevelTargetXp: currentFloor + step,
  };
}

export interface MissionRewardCalculation {
  xp: number;
  influence: number;
}

export function calculateMissionRewards(input: {
  xpReward: number;
  influenceReward: number;
}): MissionRewardCalculation {
  return {
    xp: Math.max(0, Math.floor(input.xpReward)),
    influence: Math.max(0, Math.floor(input.influenceReward)),
  };
}

export interface MissionEligibilityInput {
  isActive: boolean;
  isRepeatable: boolean;
  cooldownMinutes: number | null;
  lastCompletedAt: Date | null;
  now?: Date;
}

export type MissionEligibilityResult =
  | { allowed: true }
  | {
      allowed: false;
      code:
        | "MISSION_INACTIVE"
        | "MISSION_ALREADY_COMPLETED"
        | "MISSION_COOLDOWN";
      message: string;
      nextAvailableAt?: Date;
    };

/**
 * Validates whether a player is eligible to complete a mission given its
 * active status, repeatability, and cooldown constraints.
 */
export function canCompleteMission(
  input: MissionEligibilityInput,
): MissionEligibilityResult {
  if (!input.isActive) {
    return {
      allowed: false,
      code: "MISSION_INACTIVE",
      message: "Bu görev şu anda aktif değil.",
    };
  }

  if (!input.lastCompletedAt) {
    return { allowed: true };
  }

  if (!input.isRepeatable) {
    return {
      allowed: false,
      code: "MISSION_ALREADY_COMPLETED",
      message: "Bu tek seferlik görev zaten tamamlandı.",
    };
  }

  if (input.cooldownMinutes && input.cooldownMinutes > 0) {
    const now = input.now ?? new Date();
    const cooldownMs = input.cooldownMinutes * 60_000;
    const nextAvailableAt = new Date(input.lastCompletedAt.getTime() + cooldownMs);

    if (now.getTime() < nextAvailableAt.getTime()) {
      return {
        allowed: false,
        code: "MISSION_COOLDOWN",
        message: "Bu görevi tekrar tamamlamak için bekleme süresinin dolmasını beklemelisiniz.",
        nextAvailableAt,
      };
    }
  }

  return { allowed: true };
}

export interface InfluenceStanding {
  userId: string;
  influenceScore: number;
}

export interface OwnershipResolutionInput {
  currentOwnerId: string | null;
  captureThreshold: number;
  standings: InfluenceStanding[];
}

export interface OwnershipResolutionResult {
  nextOwnerId: string | null;
  ownerInfluence: number;
  ownershipChanged: boolean;
  previousOwnerId: string | null;
}

/**
 * Resolves territory ownership based on:
 * 1. Minimum `captureThreshold` requirement
 * 2. Strict leadership over the incumbent owner (tie goes to incumbent)
 * 3. Highest influence score when the territory is currently unowned
 */
export function resolveTerritoryOwnership(
  input: OwnershipResolutionInput,
): OwnershipResolutionResult {
  const { currentOwnerId, captureThreshold, standings } = input;

  const eligible = standings
    .filter((entry) => entry.influenceScore >= captureThreshold)
    .sort((a, b) => b.influenceScore - a.influenceScore);

  if (eligible.length === 0) {
    return {
      nextOwnerId: null,
      ownerInfluence: 0,
      ownershipChanged: currentOwnerId !== null,
      previousOwnerId: currentOwnerId,
    };
  }

  const topCandidate = eligible[0];

  if (!currentOwnerId) {
    return {
      nextOwnerId: topCandidate.userId,
      ownerInfluence: topCandidate.influenceScore,
      ownershipChanged: true,
      previousOwnerId: null,
    };
  }

  const incumbentEntry = eligible.find(
    (entry) => entry.userId === currentOwnerId,
  );

  // If the current owner still meets the threshold and is tied for first,
  // incumbent keeps control (challenger must strictly exceed current owner).
  if (
    incumbentEntry &&
    topCandidate.influenceScore <= incumbentEntry.influenceScore
  ) {
    return {
      nextOwnerId: currentOwnerId,
      ownerInfluence: incumbentEntry.influenceScore,
      ownershipChanged: false,
      previousOwnerId: currentOwnerId,
    };
  }

  return {
    nextOwnerId: topCandidate.userId,
    ownerInfluence: topCandidate.influenceScore,
    ownershipChanged: topCandidate.userId !== currentOwnerId,
    previousOwnerId: currentOwnerId,
  };
}
