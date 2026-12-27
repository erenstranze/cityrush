import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACTIVE_CITY } from "@/lib/city-config";
import { buildCityLeaderboard } from "@/server/services/leaderboard.service";

const serviceSource = readFileSync("src/server/services/leaderboard.service.ts", "utf8");

const cityStats = [
  {
    id: "eskisehir-player-1",
    username: "esk_runner",
    displayName: "Eskişehir Runner",
    cityKey: "eskisehir",
    xp: 350,
  },
  {
    id: "ankara-player-1",
    username: "ankara_runner",
    displayName: "Ankara Runner",
    cityKey: "ankara",
    xp: 1500,
  },
  {
    id: "eskisehir-player-2",
    username: "esk_sprinter",
    displayName: "Eskişehir Sprinter",
    cityKey: "eskisehir",
    xp: 220,
  },
];

describe("city-scoped leaderboard", () => {
  it.each(["all", "week"] as const)(
    "keeps Ankara stats out of the Eskişehir %s leaderboard",
    (period) => {
      const result = buildCityLeaderboard(
        cityStats,
        ACTIVE_CITY.key,
        period,
        "eskisehir-player-2",
      );

      expect(result.entries.map((entry) => entry.id)).toEqual([
        "eskisehir-player-1",
        "eskisehir-player-2",
      ]);
      expect(result.entries.map((entry) => entry.xp)).toEqual([350, 220]);
      expect(result.currentUser?.rank).toBe(2);
    },
  );

  it("scopes completion totals through each mission's territory in the database query", () => {
    expect(serviceSource).toContain(".innerJoin(missions, eq(missionCompletions.missionId, missions.id))");
    expect(serviceSource).toContain(".innerJoin(territories, eq(missions.territoryId, territories.id))");
    expect(serviceSource).toContain("eq(territories.cityKey, ACTIVE_CITY.key)");
    expect(serviceSource).toContain("gte(missionCompletions.completedAt, since)");
  });

  it("surfaces Influence, owned territory count and the gap to the player ahead", () => {
    const result = buildCityLeaderboard(
      [
        {
          id: "eren",
          username: "erenstranze",
          displayName: "Eren",
          cityKey: "eskisehir",
          xp: 3420,
          influence: 4950,
          ownedTerritories: 6,
        },
        {
          id: "demo_01",
          username: "demo_player_01",
          displayName: "Mert Kaya",
          cityKey: "eskisehir",
          xp: 4240,
          influence: 4380,
          ownedTerritories: 1,
        },
        {
          id: "demo_02",
          username: "demo_player_02",
          displayName: "Deniz Yıldız",
          cityKey: "eskisehir",
          xp: 3240,
          influence: 4680,
          ownedTerritories: 1,
        },
        {
          id: "ankara",
          username: "ankara_player",
          displayName: "Ankara",
          cityKey: "ankara",
          xp: 9000,
          influence: 9000,
          ownedTerritories: 8,
        },
      ],
      ACTIVE_CITY.key,
      "all",
      "eren",
    );

    expect(result.entries.map((entry) => entry.username)).toEqual([
      "demo_player_01",
      "erenstranze",
      "demo_player_02",
    ]);
    expect(result.entries.map((entry) => entry.ownedTerritories)).toEqual([
      1, 6, 1,
    ]);
    expect(result.entries.map((entry) => entry.influence)).toEqual([
      4380, 4950, 4680,
    ]);
    expect(result.currentUser).toMatchObject({
      id: "eren",
      rank: 2,
      influence: 4950,
      ownedTerritories: 6,
      xpToAhead: 820,
      playerAhead: {
        id: "demo_01",
        displayName: "Mert Kaya",
        rank: 1,
        xp: 4240,
      },
    });
    expect(result.entries.find((entry) => entry.id === "eren")?.isCurrentUser).toBe(
      true,
    );
  });

  it("computes weekly Influence from city-scoped weekly completions", () => {
    expect(serviceSource).toMatch(
      /period === "week"[\s\S]*?missionCompletions\.earnedInfluence[\s\S]*?groupBy\(missionCompletions\.userId\)/,
    );
    expect(serviceSource).toContain("eq(territories.cityKey, ACTIVE_CITY.key)");
    expect(serviceSource).toContain('period === "week"');
  });
});
