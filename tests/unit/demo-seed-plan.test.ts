import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEMO_PLAYER_DEFINITIONS,
  DEMO_USERNAMES,
  buildDemoSeedPlan,
  demoUuid,
} from "@/db/demo-seed-plan";
import { ESKISEHIR_TERRITORIES } from "@/db/seed-data";
import { calculateLevelFromXp } from "@/lib/game-rules";

const EREN_ID = "4847c3e6-4052-4ded-baf3-947c21657121";
const EREN_XP = 3420;
const EREN_INFLUENCE: Record<string, number> = {
  "eskisehir-71-evler": 330,
  "eskisehir-adalar": 300,
  "eskisehir-anadolu-universitesi": 340,
  "eskisehir-gari": 340,
  "eskisehir-kentpark": 350,
  "eskisehir-odunpazari": 1670,
  "eskisehir-osmangazi-universitesi": 1270,
  "eskisehir-sazova": 350,
};
const NOW = new Date("2026-12-26T12:00:00.000Z");

function buildPlan(existingDemoProfileIds?: Record<string, string>) {
  return buildDemoSeedPlan({
    now: NOW,
    territories: ESKISEHIR_TERRITORIES.map((territory) => ({
      slug: territory.slug,
      name: territory.name,
      captureThreshold: territory.captureThreshold,
      ownerId: EREN_ID,
      ownerInfluence: EREN_INFLUENCE[territory.slug],
    })),
    existingInfluences: ESKISEHIR_TERRITORIES.map((territory) => ({
      territorySlug: territory.slug,
      userId: EREN_ID,
      influenceScore: EREN_INFLUENCE[territory.slug],
    })),
    existingDemoProfileIds,
  });
}

describe("deterministic demo city seed plan", () => {
  it("defines exactly six fixed demo-player identifiers", () => {
    expect(DEMO_PLAYER_DEFINITIONS).toHaveLength(6);
    expect(DEMO_USERNAMES).toEqual([
      "demo_player_01",
      "demo_player_02",
      "demo_player_03",
      "demo_player_04",
      "demo_player_05",
      "demo_player_06",
    ]);
    expect(new Set(DEMO_USERNAMES).size).toBe(6);
  });

  it("keeps XP, level, Influence and weekly totals internally consistent", () => {
    const plan = buildPlan();
    const weekStart = new Date("2026-12-21T00:00:00.000Z");

    for (const player of plan.players) {
      const xpFromCompletions = player.completions.reduce(
        (total, completion) => total + completion.earnedXp,
        0,
      );
      expect(player.xp).toBe(xpFromCompletions);
      expect(player.level).toBe(calculateLevelFromXp(player.xp));
      expect(player.level).toBeGreaterThanOrEqual(1);
      expect(player.currentWeekXp).toBeGreaterThan(0);

      const weekXp = player.completions
        .filter(
          (completion) =>
            completion.completedAt >= weekStart &&
            completion.completedAt <= NOW,
        )
        .reduce((total, completion) => total + completion.earnedXp, 0);
      expect(player.currentWeekXp).toBe(weekXp);

      for (const influence of player.influences) {
        const influenceFromCompletions = player.completions
          .filter(
            (completion) => completion.territorySlug === influence.territorySlug,
          )
          .reduce(
            (total, completion) => total + completion.earnedInfluence,
            0,
          );
        expect(influence.influenceScore).toBe(influenceFromCompletions);
      }

      expect(player.activities.length).toBeGreaterThan(0);
      expect(player.joinedAt.getTime()).toBeLessThan(
        Math.min(
          ...player.completions.map((completion) =>
            completion.completedAt.getTime(),
          ),
        ),
      );
      for (const activity of player.activities) {
        expect(activity.createdAt.getTime()).toBeGreaterThanOrEqual(
          player.joinedAt.getTime(),
        );
        expect(activity.createdAt.getTime()).toBeLessThanOrEqual(
          NOW.getTime(),
        );
      }
    }
  });

  it("produces varied strength tiers with Eren in second place", () => {
    const plan = buildPlan();
    const xp = Object.fromEntries(
      plan.players.map((player) => [player.username, player.xp]),
    );

    expect(xp.demo_player_01).toBeGreaterThan(EREN_XP);
    expect(EREN_XP).toBeGreaterThan(xp.demo_player_02);
    expect(xp.demo_player_02).toBeGreaterThan(xp.demo_player_03);
    expect(xp.demo_player_03).toBeGreaterThan(xp.demo_player_04);
    expect(xp.demo_player_04).toBeGreaterThan(xp.demo_player_05);
    expect(xp.demo_player_05).toBeGreaterThan(xp.demo_player_06);

    expect(plan.players.map((player) => player.level)).toEqual([
      8, 7, 5, 4, 3, 1,
    ]);
    const second = plan.players[1];
    expect(EREN_XP - second.xp).toBe(180);
  });

  it("assigns Odunpazarı and Osmangazi to demo owners while preserving Eren's other territories", () => {
    const plan = buildPlan();
    const odun = plan.ownership.find(
      (entry) => entry.territorySlug === "eskisehir-odunpazari",
    );
    const osmangazi = plan.ownership.find(
      (entry) => entry.territorySlug === "eskisehir-osmangazi-universitesi",
    );

    expect(odun?.ownerUsername).toBe("demo_player_02");
    expect(osmangazi?.ownerUsername).toBe("demo_player_01");
    expect(plan.totals.demoOwnedTerritories).toBe(2);

    for (const entry of plan.ownership) {
      if (entry.ownerUsername) {
        expect(entry.capturedAt).toBeInstanceOf(Date);
        expect(entry.ownerInfluence).toBeGreaterThanOrEqual(1);
        const owner = plan.players.find(
          (player) => player.username === entry.ownerUsername,
        );
        expect(
          owner?.activities.some(
            (activity) =>
              activity.type === "TERRITORY_CAPTURED" &&
              activity.territorySlug === entry.territorySlug &&
              activity.metadata.newOwnerId === owner.id,
          ),
        ).toBe(true);
      } else {
        // Real Eren keeps ownership of every territory he still leads.
        expect(entry.ownerId).toBe(EREN_ID);
        expect(entry.ownerUsername).toBeNull();
      }
      const erenStanding = entry.finalStandings.find(
        (standing) => standing.userId === EREN_ID,
      );
      expect(erenStanding?.influenceScore).toBe(
        EREN_INFLUENCE[entry.territorySlug],
      );
    }
  });

  it("includes real game activity event types for demo players", () => {
    const plan = buildPlan();
    const activities = plan.players.flatMap((player) => player.activities);
    const types = new Set(activities.map((activity) => activity.type));

    expect(types.has("USER_JOINED")).toBe(true);
    expect(types.has("MISSION_COMPLETED")).toBe(true);
    expect(types.has("LEVEL_UP")).toBe(true);
    expect(types.has("TERRITORY_CAPTURED")).toBe(true);

    const ids = [
      ...plan.players.flatMap((player) =>
        player.completions.map((completion) => completion.id),
      ),
      ...activities.map((activity) => activity.id),
    ];
    expect(new Set(ids).size).toBe(ids.length);

    const levelUp = activities.find((activity) => activity.type === "LEVEL_UP");
    expect(levelUp?.metadata.newLevel).toBeTypeOf("number");
    const missionComplete = activities.find(
      (activity) => activity.type === "MISSION_COMPLETED",
    );
    expect(missionComplete?.metadata.earnedXp).toBeTypeOf("number");
    expect(missionComplete?.metadata.earnedInfluence).toBeTypeOf("number");
  });

  it("is deterministic across runs and keeps existing demo profile ids", () => {
    const first = buildPlan();
    const second = buildPlan();
    expect(first.players.map((player) => player.id)).toEqual(
      second.players.map((player) => player.id),
    );
    expect(
      first.players.map((player) => player.activities.map((activity) => activity.id)),
    ).toEqual(
      second.players.map((player) => player.activities.map((activity) => activity.id)),
    );

    const legacyId = "8daa7c4e-d4cc-4218-8b3b-c14be8bbe349";
    const withLegacy = buildPlan({ demo_player_01: legacyId });
    // Already-seeded legacy ids stay stable instead of duplicating profiles.
    expect(withLegacy.players[0].id).toBe(legacyId);
    expect(demoUuid("profile", "demo_player_01")).toBe(
      demoUuid("profile", "demo_player_01"),
    );
    expect(demoUuid("profile", "demo_player_01")).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});

describe("demo seed persistence guarantees", () => {
  const seedSource = readFileSync("src/db/demo-seed.ts", "utf8");
  const entrySource = readFileSync("src/db/seed.ts", "utf8");

  it("is wired into the idempotent city seed", () => {
    expect(entrySource).toContain("seedDemoPlayers");
    expect(entrySource).toContain("--no-demo");
  });

  it("only deletes rows owned by demo profile ids and never deletes profiles", () => {
    expect(seedSource).toMatch(
      /delete\(missionCompletions\)\s*\.where\(inArray\(missionCompletions\.userId, demoIds\)\)/,
    );
    expect(seedSource).toMatch(
      /delete\(missionSessions\)\s*\.where\(inArray\(missionSessions\.userId, demoIds\)\)/,
    );
    expect(seedSource).toMatch(
      /delete\(activityEvents\)\s*\.where\(inArray\(activityEvents\.actorId, demoIds\)\)/,
    );
    expect(seedSource).toMatch(
      /delete\(notifications\)\s*\.where\(inArray\(notifications\.userId, demoIds\)\)/,
    );
    expect(seedSource).toMatch(
      /delete\(territoryInfluences\)\s*\.where\(inArray\(territoryInfluences\.userId, demoIds\)\)/,
    );
    expect(seedSource).not.toMatch(/delete\(profiles\)/);
    expect(seedSource).toContain("target: profiles.username");
    expect(seedSource).toContain("Refusing to seed demo username");
  });
});
