import { createHash } from "node:crypto";
import { calculateLevelFromXp, resolveTerritoryOwnership } from "@/lib/game-rules";
import type { ActivityType } from "@/types/game";
import { ESKISEHIR_MISSIONS } from "./seed-data";

/**
 * Pure, deterministic demo-city state builder.
 * No database access here so tests can verify that XP, level, Influence,
 * territory ownership and activity events stay internally consistent.
 */

export type DemoSeedBucket = "current" | "previous" | "older";

export interface DemoPlayerDefinition {
  username: string;
  displayName: string;
  avatarColor: string;
  bio: string;
  joinedDaysAgo: number;
  plan: Array<{
    slug: string;
    count: number;
    bucket: DemoSeedBucket;
  }>;
}

const MISSION_SLUG = {
  adalarCheckIn: "eskisehir-adalar-porsuk-checkin",
  adalarExplore: "eskisehir-adalar-rota",
  odunCheckIn: "eskisehir-odunpazari-checkin",
  odunTactical: "eskisehir-odunpazari-tactical",
  gariCheckIn: "eskisehir-gari-checkin",
  gariExplore: "eskisehir-gari-explore",
  sazovaCheckIn: "eskisehir-sazova-checkin",
  sazovaExplore: "eskisehir-sazova-explore",
  anadoluCheckIn: "eskisehir-anadolu-checkin",
  anadoluExplore: "eskisehir-anadolu-explore",
  kentparkCheckIn: "eskisehir-kentpark-checkin",
  kentparkExplore: "eskisehir-kentpark-explore",
  osmangaziCheckIn: "eskisehir-osmangazi-checkin",
  osmangaziTactical: "eskisehir-osmangazi-tactical",
  evlerCheckIn: "eskisehir-71-evler-checkin",
  evlerExplore: "eskisehir-71-evler-explore",
} as const;

export const DEMO_PLAYER_DEFINITIONS: DemoPlayerDefinition[] = [
  {
    username: "demo_player_01",
    displayName: "Mert Kaya",
    avatarColor: "#F59E0B",
    bio: "Şehir merkezi ve Odunpazarı hattında etki kuruyor.",
    joinedDaysAgo: 30,
    plan: [
      // Adalar
      { slug: MISSION_SLUG.adalarCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.adalarExplore, count: 1, bucket: "previous" },
      // Odunpazarı: check-in + 8 tekrar eden taktik hamle
      { slug: MISSION_SLUG.odunCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.odunTactical, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.odunTactical, count: 7, bucket: "previous" },
      // Garı
      { slug: MISSION_SLUG.gariCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.gariExplore, count: 1, bucket: "current" },
      // Sazova
      { slug: MISSION_SLUG.sazovaCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.sazovaExplore, count: 1, bucket: "current" },
      // Anadolu
      { slug: MISSION_SLUG.anadoluCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.anadoluExplore, count: 1, bucket: "previous" },
      // Kentpark
      { slug: MISSION_SLUG.kentparkCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.kentparkExplore, count: 1, bucket: "previous" },
      // Osmangazi: check-in + 6 tekrar eden taktik hamle (bölge sahibi)
      { slug: MISSION_SLUG.osmangaziCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.osmangaziTactical, count: 2, bucket: "current" },
      { slug: MISSION_SLUG.osmangaziTactical, count: 4, bucket: "previous" },
      // 71 Evler
      { slug: MISSION_SLUG.evlerCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.evlerExplore, count: 1, bucket: "previous" },
    ],
  },
  {
    username: "demo_player_02",
    displayName: "Deniz Yıldız",
    avatarColor: "#A855F7",
    bio: "Odunpazarı hattında tempoyu yükselten rakipsin.",
    joinedDaysAgo: 24,
    plan: [
      // Odunpazarı: check-in + 9 tekrar eden taktik hamle (bölge sahibi)
      { slug: MISSION_SLUG.odunCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.odunTactical, count: 4, bucket: "current" },
      { slug: MISSION_SLUG.odunTactical, count: 5, bucket: "previous" },
      // Adalar
      { slug: MISSION_SLUG.adalarCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.adalarExplore, count: 1, bucket: "current" },
      // Garı
      { slug: MISSION_SLUG.gariCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.gariExplore, count: 1, bucket: "previous" },
      // Sazova
      { slug: MISSION_SLUG.sazovaCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.sazovaExplore, count: 1, bucket: "current" },
      // Anadolu
      { slug: MISSION_SLUG.anadoluCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.anadoluExplore, count: 1, bucket: "previous" },
      // Kentpark
      { slug: MISSION_SLUG.kentparkCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.kentparkExplore, count: 1, bucket: "previous" },
      // 71 Evler
      { slug: MISSION_SLUG.evlerCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.evlerExplore, count: 1, bucket: "previous" },
    ],
  },
  {
    username: "demo_player_03",
    displayName: "Ece Demir",
    avatarColor: "#06B6D4",
    bio: "Kampüs ve gar hattında dengeli ilerleyen orta sıra pilotu.",
    joinedDaysAgo: 18,
    plan: [
      { slug: MISSION_SLUG.adalarCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.adalarExplore, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.gariCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.gariExplore, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.anadoluCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.anadoluExplore, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.evlerCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.evlerExplore, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.sazovaCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.sazovaExplore, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.kentparkCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.odunCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.osmangaziCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.osmangaziTactical, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.osmangaziTactical, count: 3, bucket: "previous" },
    ],
  },
  {
    username: "demo_player_04",
    displayName: "Can Aydın",
    avatarColor: "#10B981",
    bio: "Yükselen tempoyla şehirde görünürlük kazanıyor.",
    joinedDaysAgo: 11,
    plan: [
      { slug: MISSION_SLUG.adalarCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.adalarExplore, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.gariCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.gariExplore, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.evlerCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.evlerExplore, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.sazovaCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.sazovaExplore, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.kentparkExplore, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.anadoluExplore, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.osmangaziCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.odunCheckIn, count: 1, bucket: "previous" },
    ],
  },
  {
    username: "demo_player_05",
    displayName: "Selin Arslan",
    avatarColor: "#F43F5E",
    bio: "Şehri yeni keşfetmeye başlayan düşük tempolu pilot.",
    joinedDaysAgo: 6,
    plan: [
      { slug: MISSION_SLUG.adalarCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.odunCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.gariCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.sazovaCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.anadoluCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.kentparkCheckIn, count: 1, bucket: "previous" },
      { slug: MISSION_SLUG.osmangaziCheckIn, count: 1, bucket: "current" },
      { slug: MISSION_SLUG.evlerCheckIn, count: 1, bucket: "previous" },
    ],
  },
  {
    username: "demo_player_06",
    displayName: "Emre Çelik",
    avatarColor: "#E2E8F0",
    bio: "CityRush'a yeni katılan çaylak pilot.",
    joinedDaysAgo: 2,
    plan: [
      { slug: MISSION_SLUG.adalarCheckIn, count: 1, bucket: "current" },
    ],
  },
];

export const DEMO_USERNAMES = DEMO_PLAYER_DEFINITIONS.map((p) => p.username);

const UUID_NAMESPACE = "cityrush-demo-v1";

/** Stable UUID-shaped identifier so re-seeding updates rows instead of duplicating them. */
export function demoUuid(kind: string, key: string): string {
  const hex = createHash("sha256")
    .update(`${UUID_NAMESPACE}:${kind}:${key}`)
    .digest("hex")
    .slice(0, 32)
    .split("");
  hex[12] = "4";
  hex[16] = ((Number.parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const value = hex.join("");
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}

export interface DemoPlanTerritoryInput {
  slug: string;
  name: string;
  captureThreshold: number;
  ownerId: string | null;
  ownerInfluence: number;
}

export interface DemoPlanStandingInput {
  territorySlug: string;
  userId: string;
  influenceScore: number;
}

export interface DemoSeedPlanInput {
  now: Date;
  territories: DemoPlanTerritoryInput[];
  existingInfluences: DemoPlanStandingInput[];
  /** Existing DB profile ids keyed by username (keeps legacy demo rows stable). */
  existingDemoProfileIds?: Record<string, string>;
}

export interface DemoCompletionSeed {
  id: string;
  username: string;
  userId: string;
  missionSlug: string;
  missionTitle: string;
  missionCategory: "EXPLORE" | "CHECK_IN" | "TACTICAL";
  territorySlug: string;
  territoryName: string;
  earnedXp: number;
  earnedInfluence: number;
  completedAt: Date;
}

export interface DemoActivitySeed {
  id: string;
  username: string;
  userId: string;
  type: ActivityType;
  territorySlug: string | null;
  missionSlug: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export interface DemoPlayerSeed {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
  bio: string;
  xp: number;
  level: number;
  joinedAt: Date;
  currentWeekXp: number;
  completions: DemoCompletionSeed[];
  influences: Array<{ territorySlug: string; influenceScore: number }>;
  activities: DemoActivitySeed[];
}

export interface DemoTerritoryOwnershipSeed {
  territorySlug: string;
  ownerUsername: string | null;
  ownerId: string | null;
  ownerInfluence: number;
  capturedAt: Date | null;
  finalStandings: Array<{ userId: string; influenceScore: number }>;
}

export interface DemoSeedPlan {
  now: Date;
  weekStart: Date;
  players: DemoPlayerSeed[];
  ownership: DemoTerritoryOwnershipSeed[];
  totals: {
    players: number;
    completions: number;
    influences: number;
    activities: number;
    demoOwnedTerritories: number;
  };
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function startOfUtcWeek(now: Date): Date {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  return start;
}

function bucketTime(
  bucket: DemoSeedBucket,
  index: number,
  total: number,
  now: Date,
  weekStart: Date,
): Date {
  const fraction = total > 0 ? (index + 0.5) / total : 0.5;
  if (bucket === "current") {
    const start = weekStart.getTime();
    const end = Math.max(start, now.getTime() - 1000);
    return new Date(start + fraction * (end - start));
  }
  if (bucket === "previous") {
    const end = weekStart.getTime() - HOUR_MS;
    const start = weekStart.getTime() - 7 * DAY_MS;
    return new Date(start + fraction * (end - start));
  }
  const end = weekStart.getTime() - 7 * DAY_MS - HOUR_MS;
  const start = weekStart.getTime() - 14 * DAY_MS;
  return new Date(start + fraction * (end - start));
}

interface RawCompletion {
  definition: DemoPlayerDefinition;
  missionSlug: string;
  missionTitle: string;
  missionCategory: "EXPLORE" | "CHECK_IN" | "TACTICAL";
  territorySlug: string;
  territoryName: string;
  earnedXp: number;
  earnedInfluence: number;
  completedAt: Date;
  currentWeek: boolean;
}

export function buildDemoSeedPlan(input: DemoSeedPlanInput): DemoSeedPlan {
  const { now, territories, existingInfluences } = input;
  const weekStart = startOfUtcWeek(now);
  const territoryBySlug = new Map(territories.map((t) => [t.slug, t]));
  const missionBySlug = new Map(ESKISEHIR_MISSIONS.map((m) => [m.slug, m]));

  const players: DemoPlayerSeed[] = [];
  const profileIdByUsername = new Map<string, string>();

  for (const definition of DEMO_PLAYER_DEFINITIONS) {
    const userId =
      input.existingDemoProfileIds?.[definition.username] ??
      demoUuid("profile", definition.username);
    profileIdByUsername.set(definition.username, userId);

    const expanded = definition.plan.flatMap((entry) =>
      Array.from({ length: entry.count }, () => ({
        slug: entry.slug,
        bucket: entry.bucket,
      })),
    );

    const bucketCounts = new Map<DemoSeedBucket, number>();
    for (const item of expanded) {
      bucketCounts.set(item.bucket, (bucketCounts.get(item.bucket) ?? 0) + 1);
    }
    const bucketIndexes = new Map<DemoSeedBucket, number>();

    const rawCompletions: RawCompletion[] = [];
    for (const item of expanded) {
      const mission = missionBySlug.get(item.slug);
      if (!mission) continue;
      const territory = territoryBySlug.get(mission.territorySlug);
      if (!territory) continue;

      const bucketIndex = bucketIndexes.get(item.bucket) ?? 0;
      bucketIndexes.set(item.bucket, bucketIndex + 1);
      const bucketTotal = bucketCounts.get(item.bucket) ?? 1;
      const completedAt = bucketTime(
        item.bucket,
        bucketIndex,
        bucketTotal,
        now,
        weekStart,
      );

      rawCompletions.push({
        definition,
        missionSlug: mission.slug,
        missionTitle: mission.title,
        missionCategory: mission.category,
        territorySlug: mission.territorySlug,
        territoryName: territory.name,
        earnedXp: mission.xpReward,
        earnedInfluence: mission.influenceReward,
        completedAt,
        currentWeek: item.bucket === "current",
      });
    }

    rawCompletions.sort(
      (a, b) =>
        a.completedAt.getTime() - b.completedAt.getTime() ||
        a.missionSlug.localeCompare(b.missionSlug),
    );

    // Join must exist before the first completion.
    const earliestCompletion = rawCompletions[0]?.completedAt ?? now;
    const desiredJoin = now.getTime() - definition.joinedDaysAgo * DAY_MS;
    const joinedAt = new Date(
      Math.min(desiredJoin, earliestCompletion.getTime() - HOUR_MS),
    );

    const activities: DemoActivitySeed[] = [
      {
        id: "",
        username: definition.username,
        userId,
        type: "USER_JOINED",
        territorySlug: null,
        missionSlug: null,
        metadata: { isDemoSeed: true },
        createdAt: joinedAt,
      },
    ];

    const completions: DemoCompletionSeed[] = [];
    const influenceByTerritory = new Map<string, number>();
    const cumulativeInfluenceByTerritory = new Map<string, number>();
    let cumulativeXp = 0;
    let previousLevel = 1;
    let currentWeekXp = 0;
    let completionIndex = 0;

    for (const raw of rawCompletions) {
      completionIndex += 1;
      cumulativeXp += raw.earnedXp;
      if (raw.currentWeek) currentWeekXp += raw.earnedXp;

      const territoryInfluence =
        (cumulativeInfluenceByTerritory.get(raw.territorySlug) ?? 0) +
        raw.earnedInfluence;
      cumulativeInfluenceByTerritory.set(raw.territorySlug, territoryInfluence);
      influenceByTerritory.set(
        raw.territorySlug,
        (influenceByTerritory.get(raw.territorySlug) ?? 0) +
          raw.earnedInfluence,
      );

      const completionId = demoUuid(
        "completion",
        `${definition.username}:${String(completionIndex).padStart(2, "0")}`,
      );
      completions.push({
        id: completionId,
        username: definition.username,
        userId,
        missionSlug: raw.missionSlug,
        missionTitle: raw.missionTitle,
        missionCategory: raw.missionCategory,
        territorySlug: raw.territorySlug,
        territoryName: raw.territoryName,
        earnedXp: raw.earnedXp,
        earnedInfluence: raw.earnedInfluence,
        completedAt: raw.completedAt,
      });

      activities.push({
        id: "",
        username: definition.username,
        userId,
        type: "MISSION_COMPLETED",
        territorySlug: raw.territorySlug,
        missionSlug: raw.missionSlug,
        metadata: {
          isDemoSeed: true,
          missionTitle: raw.missionTitle,
          territoryName: raw.territoryName,
          territorySlug: raw.territorySlug,
          earnedXp: raw.earnedXp,
          earnedInfluence: raw.earnedInfluence,
          playerInfluence: territoryInfluence,
        },
        createdAt: raw.completedAt,
      });

      const nextLevel = calculateLevelFromXp(cumulativeXp);
      if (nextLevel > previousLevel) {
        for (let level = previousLevel + 1; level <= nextLevel; level += 1) {
          activities.push({
            id: "",
            username: definition.username,
            userId,
            type: "LEVEL_UP",
            territorySlug: raw.territorySlug,
            missionSlug: null,
            metadata: {
              isDemoSeed: true,
              previousLevel: level - 1,
              newLevel: level,
              xp: cumulativeXp,
            },
            createdAt: new Date(
              Math.min(
                now.getTime(),
                raw.completedAt.getTime() + (level - previousLevel) * 1000,
              ),
            ),
          });
        }
        previousLevel = nextLevel;
      }
    }

    players.push({
      id: userId,
      username: definition.username,
      displayName: definition.displayName,
      avatarColor: definition.avatarColor,
      bio: definition.bio,
      xp: cumulativeXp,
      level: calculateLevelFromXp(cumulativeXp),
      joinedAt,
      currentWeekXp,
      completions,
      influences: [...influenceByTerritory.entries()]
        .map(([territorySlug, influenceScore]) => ({
          territorySlug,
          influenceScore,
        }))
        .sort((a, b) => a.territorySlug.localeCompare(b.territorySlug)),
      activities,
    });
  }

  // Final influence standings per territory: remaining real users + demo players.
  const standingsByTerritory = new Map<
    string,
    Array<{ userId: string; influenceScore: number }>
  >();
  for (const standing of existingInfluences) {
    if (standing.influenceScore <= 0) continue;
    const list = standingsByTerritory.get(standing.territorySlug) ?? [];
    list.push({
      userId: standing.userId,
      influenceScore: standing.influenceScore,
    });
    standingsByTerritory.set(standing.territorySlug, list);
  }
  for (const player of players) {
    for (const influence of player.influences) {
      const list = standingsByTerritory.get(influence.territorySlug) ?? [];
      list.push({ userId: player.id, influenceScore: influence.influenceScore });
      standingsByTerritory.set(influence.territorySlug, list);
    }
  }

  const demoPlayerById = new Map(players.map((player) => [player.id, player]));
  const ownership: DemoTerritoryOwnershipSeed[] = [];

  for (const territory of territories) {
    const standings = (standingsByTerritory.get(territory.slug) ?? []).sort(
      (a, b) =>
        b.influenceScore - a.influenceScore || a.userId.localeCompare(b.userId),
    );
    const resolution = resolveTerritoryOwnership({
      currentOwnerId: territory.ownerId,
      captureThreshold: territory.captureThreshold,
      standings,
    });
    const owner = resolution.nextOwnerId
      ? demoPlayerById.get(resolution.nextOwnerId) ?? null
      : null;

    ownership.push({
      territorySlug: territory.slug,
      ownerUsername: owner?.username ?? null,
      ownerId: resolution.nextOwnerId,
      ownerInfluence: resolution.ownerInfluence,
      capturedAt: null,
      finalStandings: standings,
    });

    if (!owner) continue;

    const ownerInfluence = owner.influences.find(
      (entry) => entry.territorySlug === territory.slug,
    )?.influenceScore ?? 0;
    const competitorMax = standings
      .filter((entry) => entry.userId !== owner.id)
      .reduce((max, entry) => Math.max(max, entry.influenceScore), 0);
    const requiredInfluence = Math.max(
      territory.captureThreshold,
      competitorMax + 1,
    );

    // Walk the owner's influence timeline in the territory to find the moment
    // they overtook every competitor and met the capture threshold.
    let cumulative = 0;
    let captureAt: Date | null = null;
    let actorInfluenceAtCapture = 0;
    for (const completion of owner.completions) {
      if (completion.territorySlug !== territory.slug) continue;
      cumulative += completion.earnedInfluence;
      if (cumulative >= requiredInfluence) {
        captureAt = completion.completedAt;
        actorInfluenceAtCapture = cumulative;
        break;
      }
    }
    if (!captureAt) {
      captureAt = owner.completions
        .filter((c) => c.territorySlug === territory.slug)
        .reduce<Date | null>(
          (latest, c) => (!latest || c.completedAt > latest ? c.completedAt : latest),
          null,
        ) ?? now;
      actorInfluenceAtCapture = ownerInfluence;
    }

    // Baseline "incumbent" for stable metadata: strongest real (non-demo) rival,
    // falling back to strongest competitor if only demo players exist.
    const demoIds = new Set(players.map((player) => player.id));
    const realRivals = standings.filter(
      (entry) => entry.userId !== owner.id && !demoIds.has(entry.userId),
    );
    const incumbent =
      realRivals[0] ??
      standings.find((entry) => entry.userId !== owner.id) ??
      null;

    const ownershipEntry = ownership[ownership.length - 1];
    ownershipEntry.capturedAt = captureAt;

    owner.activities.push({
      id: "",
      username: owner.username,
      userId: owner.id,
      type: "TERRITORY_CAPTURED",
      territorySlug: territory.slug,
      missionSlug: null,
      metadata: {
        isDemoSeed: true,
        previousOwnerId: incumbent?.userId ?? null,
        newOwnerId: owner.id,
        previousInfluence: incumbent?.influenceScore ?? 0,
        newInfluence: actorInfluenceAtCapture,
        actorInfluence: actorInfluenceAtCapture,
        territoryName: territory.name,
        territorySlug: territory.slug,
      },
      createdAt: captureAt,
    });
  }

  // Sort activities chronologically and assign stable ids afterwards so ids do
  // not depend on capture-event insertion order.
  for (const player of players) {
    player.activities.sort(
      (a, b) =>
        a.createdAt.getTime() - b.createdAt.getTime() ||
        a.type.localeCompare(b.type),
    );
    player.activities = player.activities.map((activity, index) => ({
      ...activity,
      id: demoUuid(
        "activity",
        `${player.username}:${String(index + 1).padStart(3, "0")}`,
      ),
    }));
  }

  const completions = players.reduce(
    (total, player) => total + player.completions.length,
    0,
  );
  const influences = players.reduce(
    (total, player) => total + player.influences.length,
    0,
  );
  const activities = players.reduce(
    (total, player) => total + player.activities.length,
    0,
  );
  const demoOwnedTerritories = ownership.filter(
    (entry) => entry.ownerUsername !== null,
  ).length;

  return {
    now,
    weekStart,
    players,
    ownership,
    totals: {
      players: players.length,
      completions,
      influences,
      activities,
      demoOwnedTerritories,
    },
  };
}
