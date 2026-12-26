/**
 * Pure domain rules for CityRush progression & territory control.
 * Kept framework- and database-free for deterministic unit testing.
 */

export const XP_PER_LEVEL_BASE = 250;
export const CHECK_IN_RADIUS_METERS = 50;
export const CHECK_IN_MAX_ACCURACY_METERS = 60;

export interface GeoCoordinate {
  latitude: number;
  longitude: number;
}

export function isValidLatitude(latitude: number): boolean {
  return Number.isFinite(latitude) && latitude >= -90 && latitude <= 90;
}

export function isValidLongitude(longitude: number): boolean {
  return Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
}

/**
 * Great-circle distance between two WGS84 points using the Haversine formula.
 * Returns meters.
 */
export function calculateDistanceMeters(
  from: GeoCoordinate,
  to: GeoCoordinate,
): number {
  const earthRadiusMeters = 6_371_000;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);
  const deltaLat = toRadians(to.latitude - from.latitude);
  const deltaLng = toRadians(to.longitude - from.longitude);

  const rawA =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2;
  const a = Math.min(1, Math.max(0, rawA));
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return earthRadiusMeters * c;
}

export interface CheckInLocationInput {
  targetLatitude: number;
  targetLongitude: number;
  playerLatitude: number;
  playerLongitude: number;
  accuracyMeters: number;
}

export type CheckInLocationEvaluation =
  | {
      valid: true;
      inRange: boolean;
      distanceMeters: number;
      remainingMeters: number;
      radiusMeters: number;
      accuracyMeters: number;
    }
  | {
      valid: false;
      code:
        | "INVALID_COORDINATES"
        | "INVALID_ACCURACY"
        | "LOCATION_ACCURACY_TOO_LOW";
      message: string;
    };

/**
 * Pure CHECK_IN location check shared by server validation and future client UI.
 * Does not make trust decisions on its own: callers must still treat coordinates
 * as untrusted input and enforce all mission/session rules server-side.
 */
export function evaluateCheckInLocation(
  input: CheckInLocationInput,
): CheckInLocationEvaluation {
  if (
    !isValidLatitude(input.targetLatitude) ||
    !isValidLongitude(input.targetLongitude) ||
    !isValidLatitude(input.playerLatitude) ||
    !isValidLongitude(input.playerLongitude)
  ) {
    return {
      valid: false,
      code: "INVALID_COORDINATES",
      message: "Konum koordinatları geçersiz.",
    };
  }

  if (!Number.isFinite(input.accuracyMeters) || input.accuracyMeters < 0) {
    return {
      valid: false,
      code: "INVALID_ACCURACY",
      message: "Konum doğruluğu geçersiz.",
    };
  }

  if (input.accuracyMeters > CHECK_IN_MAX_ACCURACY_METERS) {
    return {
      valid: false,
      code: "LOCATION_ACCURACY_TOO_LOW",
      message: "Konum doğruluğu check-in için yeterli değil.",
    };
  }

  const distanceMeters = calculateDistanceMeters(
    { latitude: input.playerLatitude, longitude: input.playerLongitude },
    { latitude: input.targetLatitude, longitude: input.targetLongitude },
  );
  const inRange = distanceMeters <= CHECK_IN_RADIUS_METERS;

  return {
    valid: true,
    inRange,
    distanceMeters,
    remainingMeters: Math.max(0, CHECK_IN_RADIUS_METERS - distanceMeters),
    radiusMeters: CHECK_IN_RADIUS_METERS,
    accuracyMeters: input.accuracyMeters,
  };
}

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
