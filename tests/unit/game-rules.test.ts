import { describe, expect, it } from "vitest";
import {
  calculateLevelFromXp,
  calculateMissionRewards,
  canCompleteMission,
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
