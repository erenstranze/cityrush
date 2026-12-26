import { describe, expect, it } from "vitest";
import {
  CHECK_IN_MAX_ACCURACY_METERS,
  CHECK_IN_RADIUS_METERS,
  calculateDistanceMeters,
  calculateLevelFromXp,
  calculateMissionRewards,
  canCompleteMission,
  evaluateCheckInLocation,
  getXpRangeForLevel,
  resolveTerritoryOwnership,
} from "@/lib/game-rules";

describe("calculateLevelFromXp", () => {
  it("starts at level 1 for 0 XP", () => {
    expect(calculateLevelFromXp(0)).toBe(1);
    expect(calculateLevelFromXp(-50)).toBe(1);
  });

  it("levels up cleanly at threshold boundaries", () => {
    expect(calculateLevelFromXp(249)).toBe(1);
    expect(calculateLevelFromXp(250)).toBe(2);
    expect(calculateLevelFromXp(599)).toBe(2);
    expect(calculateLevelFromXp(600)).toBe(3);
  });

  it("returns matching floor and target bounds for a level", () => {
    expect(getXpRangeForLevel(1)).toEqual({
      currentLevelFloorXp: 0,
      nextLevelTargetXp: 250,
    });
    expect(getXpRangeForLevel(2)).toEqual({
      currentLevelFloorXp: 250,
      nextLevelTargetXp: 600,
    });
  });
});

describe("calculateMissionRewards", () => {
  it("returns non-negative integer rewards", () => {
    expect(
      calculateMissionRewards({ xpReward: 120, influenceReward: 160 }),
    ).toEqual({ xp: 120, influence: 160 });

    expect(
      calculateMissionRewards({ xpReward: -20, influenceReward: -5 }),
    ).toEqual({ xp: 0, influence: 0 });
  });
});

describe("canCompleteMission", () => {
  it("blocks inactive missions", () => {
    const result = canCompleteMission({
      isActive: false,
      isRepeatable: true,
      cooldownMinutes: null,
      lastCompletedAt: null,
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.code).toBe("MISSION_INACTIVE");
    }
  });

  it("blocks duplicate completion on non-repeatable missions", () => {
    const result = canCompleteMission({
      isActive: true,
      isRepeatable: false,
      cooldownMinutes: null,
      lastCompletedAt: new Date("2026-12-08T08:00:00Z"),
    });
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.code).toBe("MISSION_ALREADY_COMPLETED");
    }
  });

  it("enforces cooldown window on repeatable missions", () => {
    const lastCompletedAt = new Date("2026-12-08T10:00:00Z");
    const duringCooldown = canCompleteMission({
      isActive: true,
      isRepeatable: true,
      cooldownMinutes: 15,
      lastCompletedAt,
      now: new Date("2026-12-08T10:10:00Z"),
    });
    expect(duringCooldown.allowed).toBe(false);
    if (!duringCooldown.allowed) {
      expect(duringCooldown.code).toBe("MISSION_COOLDOWN");
      expect(duringCooldown.nextAvailableAt?.toISOString()).toBe(
        "2026-12-08T10:15:00.000Z",
      );
    }

    const afterCooldown = canCompleteMission({
      isActive: true,
      isRepeatable: true,
      cooldownMinutes: 15,
      lastCompletedAt,
      now: new Date("2026-12-08T10:15:00Z"),
    });
    expect(afterCooldown.allowed).toBe(true);
  });
});

describe("CHECK_IN distance and location rules", () => {
  const targetLatitude = 39.777442;
  const targetLongitude = 30.515249;

  it("exposes the CHECK_IN radius and accuracy limits", () => {
    expect(CHECK_IN_RADIUS_METERS).toBe(50);
    expect(CHECK_IN_MAX_ACCURACY_METERS).toBe(60);
  });

  it("returns zero distance for identical coordinates", () => {
    const distance = calculateDistanceMeters(
      { latitude: targetLatitude, longitude: targetLongitude },
      { latitude: targetLatitude, longitude: targetLongitude },
    );
    expect(distance).toBe(0);
  });

  it("computes Haversine distance in meters with reasonable accuracy", () => {
    const oneDegreeNorth = calculateDistanceMeters(
      { latitude: targetLatitude, longitude: targetLongitude },
      { latitude: targetLatitude + 1, longitude: targetLongitude },
    );
    expect(oneDegreeNorth).toBeGreaterThan(111_000);
    expect(oneDegreeNorth).toBeLessThan(111_400);
  });

  it("accepts the exact target coordinate with zero distance", () => {
    const result = evaluateCheckInLocation({
      targetLatitude,
      targetLongitude,
      playerLatitude: targetLatitude,
      playerLongitude: targetLongitude,
      accuracyMeters: 20,
    });

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.inRange).toBe(true);
      expect(result.distanceMeters).toBe(0);
      expect(result.remainingMeters).toBe(CHECK_IN_RADIUS_METERS);
      expect(result.radiusMeters).toBe(CHECK_IN_RADIUS_METERS);
      expect(result.accuracyMeters).toBe(20);
    }
  });

  it("accepts a point inside the 50m radius", () => {
    const result = evaluateCheckInLocation({
      targetLatitude,
      targetLongitude,
      playerLatitude: targetLatitude + 0.0003,
      playerLongitude: targetLongitude,
      accuracyMeters: 20,
    });

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.inRange).toBe(true);
      expect(result.distanceMeters).toBeGreaterThan(0);
      expect(result.distanceMeters).toBeLessThanOrEqual(
        CHECK_IN_RADIUS_METERS,
      );
      expect(result.remainingMeters).toBeGreaterThan(0);
    }
  });

  it("rejects a point outside the 50m radius", () => {
    const result = evaluateCheckInLocation({
      targetLatitude,
      targetLongitude,
      playerLatitude: targetLatitude + 0.0006,
      playerLongitude: targetLongitude,
      accuracyMeters: 20,
    });

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.inRange).toBe(false);
      expect(result.distanceMeters).toBeGreaterThan(CHECK_IN_RADIUS_METERS);
      expect(result.remainingMeters).toBe(0);
    }
  });

  it("treats the 50m radius boundary as inclusive", () => {
    const inside = evaluateCheckInLocation({
      targetLatitude,
      targetLongitude,
      playerLatitude: targetLatitude + 0.000449,
      playerLongitude: targetLongitude,
      accuracyMeters: 10,
    });
    const outside = evaluateCheckInLocation({
      targetLatitude,
      targetLongitude,
      playerLatitude: targetLatitude + 0.000451,
      playerLongitude: targetLongitude,
      accuracyMeters: 10,
    });

    expect(inside.valid && inside.inRange).toBe(true);
    expect(outside.valid && outside.inRange).toBe(false);
  });

  it("accepts accuracy exactly at the 60m limit", () => {
    const result = evaluateCheckInLocation({
      targetLatitude,
      targetLongitude,
      playerLatitude: targetLatitude,
      playerLongitude: targetLongitude,
      accuracyMeters: CHECK_IN_MAX_ACCURACY_METERS,
    });

    expect(result.valid).toBe(true);
  });

  it("rejects accuracy above the 60m limit", () => {
    const result = evaluateCheckInLocation({
      targetLatitude,
      targetLongitude,
      playerLatitude: targetLatitude,
      playerLongitude: targetLongitude,
      accuracyMeters: CHECK_IN_MAX_ACCURACY_METERS + 1,
    });

    expect(result).toMatchObject({
      valid: false,
      code: "LOCATION_ACCURACY_TOO_LOW",
    });
  });

  it("rejects negative and non-finite accuracy values", () => {
    for (const accuracyMeters of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = evaluateCheckInLocation({
        targetLatitude,
        targetLongitude,
        playerLatitude: targetLatitude,
        playerLongitude: targetLongitude,
        accuracyMeters,
      });

      expect(result).toMatchObject({ valid: false, code: "INVALID_ACCURACY" });
    }
  });

  it("rejects invalid player and target coordinates", () => {
    const invalidInputs = [
      { playerLatitude: 91, playerLongitude: targetLongitude },
      { playerLatitude: -91, playerLongitude: targetLongitude },
      { playerLatitude: Number.NaN, playerLongitude: targetLongitude },
      { playerLatitude: targetLatitude, playerLongitude: 181 },
      { playerLatitude: targetLatitude, playerLongitude: -181 },
      { playerLatitude: targetLatitude, playerLongitude: Number.POSITIVE_INFINITY },
    ];

    for (const input of invalidInputs) {
      const result = evaluateCheckInLocation({
        targetLatitude,
        targetLongitude,
        ...input,
        accuracyMeters: 20,
      });
      expect(result).toMatchObject({
        valid: false,
        code: "INVALID_COORDINATES",
      });
    }

    const invalidTarget = evaluateCheckInLocation({
      targetLatitude: 91,
      targetLongitude,
      playerLatitude: targetLatitude,
      playerLongitude: targetLongitude,
      accuracyMeters: 20,
    });
    expect(invalidTarget).toMatchObject({
      valid: false,
      code: "INVALID_COORDINATES",
    });
  });
});

describe("resolveTerritoryOwnership", () => {
  it("keeps territory unowned when nobody meets captureThreshold", () => {
    const result = resolveTerritoryOwnership({
      currentOwnerId: null,
      captureThreshold: 500,
      standings: [
        { userId: "eren", influenceScore: 420 },
        { userId: "ahmet", influenceScore: 380 },
      ],
    });

    expect(result).toEqual({
      nextOwnerId: null,
      ownerInfluence: 0,
      ownershipChanged: false,
      previousOwnerId: null,
    });
  });

  it("assigns ownership to top player once captureThreshold is met", () => {
    const result = resolveTerritoryOwnership({
      currentOwnerId: null,
      captureThreshold: 500,
      standings: [
        { userId: "eren", influenceScore: 510 },
        { userId: "ahmet", influenceScore: 490 },
      ],
    });

    expect(result).toEqual({
      nextOwnerId: "eren",
      ownerInfluence: 510,
      ownershipChanged: true,
      previousOwnerId: null,
    });
  });

  it("transfers ownership when challenger surpasses incumbent (840 vs 720 + 150 = 870)", () => {
    const result = resolveTerritoryOwnership({
      currentOwnerId: "eren",
      captureThreshold: 500,
      standings: [
        { userId: "eren", influenceScore: 840 },
        { userId: "ahmet", influenceScore: 870 },
        { userId: "mehmet", influenceScore: 410 },
      ],
    });

    expect(result).toEqual({
      nextOwnerId: "ahmet",
      ownerInfluence: 870,
      ownershipChanged: true,
      previousOwnerId: "eren",
    });
  });

  it("preserves incumbent ownership on an exact tie", () => {
    const result = resolveTerritoryOwnership({
      currentOwnerId: "eren",
      captureThreshold: 500,
      standings: [
        { userId: "eren", influenceScore: 840 },
        { userId: "ahmet", influenceScore: 840 },
      ],
    });

    expect(result).toEqual({
      nextOwnerId: "eren",
      ownerInfluence: 840,
      ownershipChanged: false,
      previousOwnerId: "eren",
    });
  });
});
