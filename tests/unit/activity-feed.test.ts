import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  formatActivityAction,
  formatActivitySecondary,
  formatActivityTime,
} from "@/lib/activity-format";

const activitySource = readFileSync(
  "src/server/services/activity.service.ts",
  "utf8",
);
const territorySource = readFileSync(
  "src/server/services/territory.service.ts",
  "utf8",
);

describe("activity feed visibility", () => {
  it("reads city-scoped events from all actors without excluding demo players", () => {
    expect(activitySource).toContain(".innerJoin(profiles, eq(activityEvents.actorId, profiles.id))");
    expect(activitySource).toContain("or(isNull(activityEvents.territoryId), eq(territories.cityKey, ACTIVE_CITY.key))");
    expect(activitySource).not.toMatch(/isDemo/);
    expect(activitySource).not.toMatch(/is_demo/);
  });

  it("exposes recent selected-territory activity through the existing activity table", () => {
    expect(territorySource).toContain("activityEvents");
    expect(territorySource).toContain("eq(activityEvents.territoryId, territory.id)");
    expect(territorySource).toContain("recentActivity");
    expect(territorySource).toContain(".limit(5)");
  });
});

describe("Turkish activity phrasing", () => {
  const base = {
    metadata: {},
    actorName: "Mert Kaya",
  };

  it("describes demo mission, capture, level-up and join events naturally", () => {
    expect(
      formatActivityAction(
        {
          ...base,
          type: "MISSION_COMPLETED",
          missionTitle: "Odunpazarı Etki Hamlesi",
        },
        {},
      ),
    ).toBe("“Odunpazarı Etki Hamlesi” görevini tamamladı.");

    expect(
      formatActivityAction(
        {
          ...base,
          type: "TERRITORY_CAPTURED",
          metadata: { actorInfluence: 1550 },
        },
        { territoryName: "Osmangazi Üniversitesi" },
      ),
    ).toBe("Osmangazi Üniversitesi bölgesinde kontrolü ele geçirdi.");
    expect(
      formatActivitySecondary(
        {
          ...base,
          type: "TERRITORY_CAPTURED",
          metadata: { actorInfluence: 1550 },
        },
        {},
      ),
    ).toBe("1.550 INF");

    expect(
      formatActivityAction({
        ...base,
        type: "LEVEL_UP",
        metadata: { newLevel: 8 },
      }),
    ).toBe("Seviye 8'e yükseldi.");
    expect(
      formatActivityAction({ ...base, type: "USER_JOINED" }),
    ).toBe("CityRush'a katıldı.");
  });

  it("formats relative timestamps consistently", () => {
    const now = new Date("2026-12-26T12:00:00.000Z").getTime();
    expect(
      formatActivityTime("2026-12-26T11:59:40.000Z", now),
    ).toBe("Şimdi");
    expect(
      formatActivityTime("2026-12-26T11:45:00.000Z", now),
    ).toBe("15 dk önce");
    expect(
      formatActivityTime("2026-12-26T09:00:00.000Z", now),
    ).toBe("3 sa önce");
    expect(
      formatActivityTime("2026-12-24T12:00:00.000Z", now),
    ).toBe("2 gün önce");
  });
});
