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
});
