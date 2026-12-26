import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  activityEvents,
  missionCompletions,
  missionSessions,
  missions,
  notifications,
  profiles,
  territories,
  territoryInfluences,
} from "@/db/schema";

const mockAuthGetUser = vi.fn();
const mockTransaction = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      getUser: mockAuthGetUser,
    },
  })),
}));

vi.mock("@/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/db")>();
  return {
    ...actual,
    getDb: vi.fn(() => ({
      transaction: mockTransaction,
    })),
  };
});

import { POST } from "@/app/api/missions/[missionId]/complete/route";

const TERRITORY_ID = "11111111-1111-4111-8111-111111111111";
const MISSION_ID = "22222222-2222-4222-8222-222222222222";
const AHMET_PROFILE_ID = "33333333-3333-4333-8333-333333333333";
const AHMET_AUTH_ID = "44444444-4444-4444-8444-444444444444";
const EREN_PROFILE_ID = "55555555-5555-4555-8555-555555555555";

interface FakeState {
  territory: typeof territories.$inferSelect | null;
  mission: typeof missions.$inferSelect | null;
  player: typeof profiles.$inferSelect | null;
  latestCompletion: { id: string; completedAt: Date } | null;
  standings: Array<{ userId: string; influenceScore: number }>;
  upsertedInfluence: number;
  insertedCompletions: Array<Record<string, unknown>>;
  updatedProfiles: Array<Record<string, unknown>>;
  updatedTerritories: Array<Record<string, unknown>>;
  insertedActivities: Array<Record<string, unknown>>;
  insertedNotifications: Array<Record<string, unknown>>;
  sessions: Array<typeof missionSessions.$inferSelect>;
  latestSession: { status: string; missionId: string } | null;
  updatedSessions: Array<{ id: string; values: Record<string, unknown> }>;
}

function createFakeTx(state: FakeState) {
  const makeSelectChain = (rows: unknown[]) => ({
    from(table: unknown) {
      return {
        where() {
          return {
            for() {
              return {
                limit: async () => {
                  if (table === territories) {
                    return state.territory ? [state.territory] : [];
                  }
                  if (table === profiles) {
                    return state.player ? [state.player] : [];
                  }
                  if (table === missionSessions) {
                    return state.sessions.filter(
                      (session) => session.status === "ACTIVE",
                    );
                  }
                  return rows;
                },
              };
            },
            orderBy() {
              if (table === territoryInfluences) {
                return Promise.resolve(state.standings);
              }
              return {
                limit: async () => {
                  if (table === missionCompletions) {
                    return state.latestCompletion ? [state.latestCompletion] : [];
                  }
                  if (table === missionSessions) {
                    return state.latestSession ? [state.latestSession] : [];
                  }
                  return rows;
                },
              };
            },
            limit: async () => {
              if (table === missions) {
                return state.mission ? [state.mission] : [];
              }
              return rows;
            },
          };
        },
      };
    },
  });

  return {
    select: () => makeSelectChain([]),
    insert(table: unknown) {
      return {
        values(val: Record<string, unknown>) {
          if (table === missionCompletions) {
            state.insertedCompletions.push(val);
            return Promise.resolve([val]);
          }
          if (table === activityEvents) {
            state.insertedActivities.push(val);
            return {
              returning: async () => [{ id: "act-1", ...val }],
            };
          }
          if (table === notifications) {
            state.insertedNotifications.push(val);
            return {
              returning: async () => [{ id: "notif-1", ...val }],
            };
          }
          if (table === territoryInfluences) {
            return {
              onConflictDoUpdate() {
                return {
                  returning: async () => [
                    { influenceScore: state.upsertedInfluence },
                  ],
                };
              },
            };
          }
          return Promise.resolve([val]);
        },
      };
    },
    update(table: unknown) {
      return {
        set(val: Record<string, unknown>) {
          return {
            where() {
              if (table === profiles) {
                state.updatedProfiles.push(val);
              }
              if (table === territories) {
                state.updatedTerritories.push(val);
              }
              if (table === missionSessions) {
                for (const session of state.sessions) {
                  if (session.status === "ACTIVE") {
                    Object.assign(session, val);
                    state.updatedSessions.push({ id: session.id, values: val });
                  }
                }
              }
              return Promise.resolve();
            },
          };
        },
      };
    },
  };
}

function buildBaseState(overrides: Partial<FakeState> = {}): FakeState {
  const now = new Date();
  return {
    territory: {
      id: TERRITORY_ID,
      cityKey: "eskisehir",
      slug: "eskisehir-adalar",
      name: "Adalar",
      district: "Tepebaşı",
      description: "Merkez",
      h3Resolution: 9,
      h3Indexes: ["892d30993a3ffff"],
      centerLat: 39.777442,
      centerLng: 30.515249,
      radiusMeters: 650,
      difficulty: "HARD",
      captureThreshold: 500,
      ownerId: EREN_PROFILE_ID,
      ownerInfluence: 840,
      capturedAt: now,
      createdAt: now,
      updatedAt: now,
    },
    mission: {
      id: MISSION_ID,
      slug: "eskisehir-adalar-tactical",
      territoryId: TERRITORY_ID,
      title: "Adalar Etki Hamlesi",
      description: "Test",
      category: "TACTICAL",
      xpReward: 150,
      influenceReward: 150,
      isRepeatable: true,
      cooldownMinutes: 15,
      isActive: true,
      createdAt: now,
    },
    player: {
      id: AHMET_PROFILE_ID,
      authUserId: AHMET_AUTH_ID,
      username: "ahmet_06",
      displayName: "Ahmet",
      avatarColor: "#F59E0B",
      bio: "",
      xp: 120,
      level: 1,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    },
    latestCompletion: null,
    standings: [
      { userId: AHMET_PROFILE_ID, influenceScore: 870 },
      { userId: EREN_PROFILE_ID, influenceScore: 840 },
    ],
    upsertedInfluence: 870,
    insertedCompletions: [],
    updatedProfiles: [],
    updatedTerritories: [],
    insertedActivities: [],
    insertedNotifications: [],
    sessions: [],
    latestSession: null,
    updatedSessions: [],
    ...overrides,
  };
}

function callComplete(missionId: string, body: unknown) {
  return POST(
    new Request(`http://localhost/api/missions/${missionId}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ missionId }) },
  );
}

describe("POST /api/missions/[missionId]/complete", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockAuthGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const res = await callComplete(MISSION_ID, { territoryId: TERRITORY_ID });
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error.code).toBe("UNAUTHENTICATED");
  });

  it("rejects tampered payloads attempting to inject client XP or influence", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: { id: AHMET_AUTH_ID } },
      error: null,
    });

    const res = await callComplete(MISSION_ID, {
      territoryId: TERRITORY_ID,
      xp: 99999,
      influence: 99999,
    });
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("INVALID_REQUEST");
  });

  it("returns 404 for unknown mission or territory", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: { id: AHMET_AUTH_ID } },
      error: null,
    });

    const noTerritoryState = buildBaseState({ territory: null });
    mockTransaction.mockImplementation(async (cb) =>
      cb(createFakeTx(noTerritoryState)),
    );
    const res1 = await callComplete(MISSION_ID, { territoryId: TERRITORY_ID });
    expect(res1.status).toBe(404);

    const noMissionState = buildBaseState({ mission: null });
    mockTransaction.mockImplementation(async (cb) =>
      cb(createFakeTx(noMissionState)),
    );
    const res2 = await callComplete(MISSION_ID, { territoryId: TERRITORY_ID });
    expect(res2.status).toBe(404);
  });

  it("returns 409 for inactive mission, duplicate one-shot completion, and active cooldown", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: { id: AHMET_AUTH_ID } },
      error: null,
    });

    const base = buildBaseState();

    // Inactive
    const inactiveState = buildBaseState({
      mission: { ...base.mission!, isActive: false },
    });
    mockTransaction.mockImplementation(async (cb) =>
      cb(createFakeTx(inactiveState)),
    );
    const resInactive = await callComplete(MISSION_ID, {
      territoryId: TERRITORY_ID,
    });
    expect(resInactive.status).toBe(409);
    expect((await resInactive.json()).error.code).toBe("MISSION_INACTIVE");

    // Duplicate non-repeatable
    const dupState = buildBaseState({
      mission: { ...base.mission!, isRepeatable: false, cooldownMinutes: null },
      latestCompletion: { id: "comp-1", completedAt: new Date() },
    });
    mockTransaction.mockImplementation(async (cb) => cb(createFakeTx(dupState)));
    const resDup = await callComplete(MISSION_ID, {
      territoryId: TERRITORY_ID,
    });
    expect(resDup.status).toBe(409);
    expect((await resDup.json()).error.code).toBe(
      "MISSION_ALREADY_COMPLETED",
    );

    // Active cooldown
    const cooldownState = buildBaseState({
      latestCompletion: {
        id: "comp-2",
        completedAt: new Date(Date.now() - 2 * 60_000),
      },
    });
    mockTransaction.mockImplementation(async (cb) =>
      cb(createFakeTx(cooldownState)),
    );
    const resCooldown = await callComplete(MISSION_ID, {
      territoryId: TERRITORY_ID,
    });
    expect(resCooldown.status).toBe(409);
    expect((await resCooldown.json()).error.code).toBe("MISSION_COOLDOWN");
  });

  it("completes mission atomically, levels up player, transfers territory ownership, and emits events & notifications", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: { id: AHMET_AUTH_ID } },
      error: null,
    });

    // Ahmet: 120 XP -> +150 XP = 270 XP (Level 1 -> Level 2!)
    // Adalar: Eren 840 vs Ahmet 720 + 150 = 870 (captureThreshold = 500) -> Ahmet captures!
    const state = buildBaseState();
    mockTransaction.mockImplementation(async (cb) => cb(createFakeTx(state)));

    const res = await callComplete(MISSION_ID, { territoryId: TERRITORY_ID });
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json).toMatchObject({
      success: true,
      mission: { id: MISSION_ID, title: "Adalar Etki Hamlesi" },
      rewards: { xp: 150, influence: 150 },
      player: { xp: 270, level: 2, previousLevel: 1, leveledUp: true },
      territory: {
        id: TERRITORY_ID,
        slug: "eskisehir-adalar",
        ownerId: AHMET_PROFILE_ID,
        ownerInfluence: 870,
        playerInfluence: 870,
        ownerChanged: true,
      },
    });

    // Transaction outputs
    expect(state.insertedCompletions).toHaveLength(1);
    expect(state.updatedProfiles[0]).toMatchObject({ xp: 270, level: 2 });
    expect(state.updatedTerritories[0]).toMatchObject({
      ownerId: AHMET_PROFILE_ID,
      ownerInfluence: 870,
    });

    // Activity events: TERRITORY_CAPTURED, MISSION_COMPLETED, LEVEL_UP
    const activityTypes = state.insertedActivities.map((a) => a.type);
    expect(activityTypes).toContain("TERRITORY_CAPTURED");
    expect(activityTypes).toContain("MISSION_COMPLETED");
    expect(activityTypes).toContain("LEVEL_UP");

    const captureEvent = state.insertedActivities.find(
      (a) => a.type === "TERRITORY_CAPTURED",
    );
    expect(captureEvent?.metadata).toMatchObject({
      previousOwnerId: EREN_PROFILE_ID,
      newOwnerId: AHMET_PROFILE_ID,
      previousInfluence: 840,
      newInfluence: 870,
    });

    // Notifications: Ahmet gets TERRITORY_CAPTURED + LEVEL_UP; Eren gets TERRITORY_LOST
    expect(state.insertedNotifications).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          userId: AHMET_PROFILE_ID,
          type: "TERRITORY_CAPTURED",
        }),
        expect.objectContaining({
          userId: EREN_PROFILE_ID,
          type: "TERRITORY_LOST",
        }),
        expect.objectContaining({
          userId: AHMET_PROFILE_ID,
          type: "LEVEL_UP",
        }),
      ]),
    );
  });

  it("never exposes raw SQL or database internals on unexpected error", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: { id: AHMET_AUTH_ID } },
      error: null,
    });
    mockTransaction.mockRejectedValue(
      new Error("FATAL: password authentication failed for postgres"),
    );

    const res = await callComplete(MISSION_ID, { territoryId: TERRITORY_ID });
    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.error.code).toBe("INTERNAL_ERROR");
    expect(JSON.stringify(json)).not.toContain("postgres");
    expect(JSON.stringify(json)).not.toContain("FATAL");
  });
});


const CHECK_IN_ACCURACY_GOOD = 15;
const CHECK_IN_ACCURACY_BAD = 61;

function buildCheckInState(
  overrides: Partial<FakeState> = {},
): FakeState {
  const base = buildBaseState();
  const now = new Date();
  return {
    ...base,
    mission: {
      ...base.mission!,
      slug: "eskisehir-adalar-checkin",
      title: "Adalar Sinyal Noktası",
      category: "CHECK_IN",
      xpReward: 120,
      influenceReward: 170,
      isRepeatable: false,
      cooldownMinutes: null,
    },
    sessions: [
      {
        id: "checkin-session-1",
        userId: AHMET_PROFILE_ID,
        territoryId: TERRITORY_ID,
        missionId: MISSION_ID,
        status: "ACTIVE",
        startedAt: new Date(now.getTime() - 5 * 60_000),
        expiresAt: new Date(now.getTime() + 25 * 60_000),
        completedAt: null,
        lastLatitude: null,
        lastLongitude: null,
        lastAccuracyMeters: null,
        lastLocationAt: null,
      },
    ],
    ...overrides,
  };
}

function setupCheckInTransaction(state: FakeState) {
  mockTransaction.mockImplementation(async (cb) => cb(createFakeTx(state)));
  mockAuthGetUser.mockResolvedValue({
    data: { user: { id: AHMET_AUTH_ID } },
    error: null,
  });
}

describe("CHECK_IN completion security and session rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects partial GPS payloads at the validation boundary", async () => {
    const state = buildCheckInState();
    setupCheckInTransaction(state);

    const res = await callComplete(MISSION_ID, {
      latitude: 39.777442,
      longitude: 30.515249,
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("INVALID_REQUEST");
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("rejects GPS payloads that include a client territoryId", async () => {
    const state = buildCheckInState();
    setupCheckInTransaction(state);

    const res = await callComplete(MISSION_ID, {
      territoryId: TERRITORY_ID,
      latitude: 39.777442,
      longitude: 30.515249,
      accuracy: CHECK_IN_ACCURACY_GOOD,
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("INVALID_REQUEST");
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("rejects tampered trust fields like distance or inRange", async () => {
    const state = buildCheckInState();
    setupCheckInTransaction(state);

    const res = await callComplete(MISSION_ID, {
      latitude: 39.777442,
      longitude: 30.515249,
      accuracy: CHECK_IN_ACCURACY_GOOD,
      distance: 0,
      inRange: true,
      xp: 99999,
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("INVALID_REQUEST");
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("rejects CHECK_IN completion without an ACTIVE session", async () => {
    const state = buildCheckInState({ sessions: [] });
    setupCheckInTransaction(state);

    const res = await callComplete(MISSION_ID, {
      latitude: 39.777442,
      longitude: 30.515249,
      accuracy: CHECK_IN_ACCURACY_GOOD,
    });
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("MISSION_SESSION_REQUIRED");
    expect(state.insertedCompletions).toHaveLength(0);
  });

  it("maps expired, cancelled and completed session states", async () => {
    const active = buildCheckInState();
    const expiredSession = {
      ...active.sessions[0],
      expiresAt: new Date(Date.now() - 60_000),
    };
    const expiredState = buildCheckInState({ sessions: [expiredSession] });
    setupCheckInTransaction(expiredState);
    const expiredRes = await callComplete(MISSION_ID, {
      latitude: 39.777442,
      longitude: 30.515249,
      accuracy: CHECK_IN_ACCURACY_GOOD,
    });
    expect(expiredRes.status).toBe(409);
    expect((await expiredRes.json()).error.code).toBe("MISSION_SESSION_EXPIRED");

    const cancelledState = buildCheckInState({
      sessions: [],
      latestSession: { status: "CANCELLED", missionId: MISSION_ID },
    });
    setupCheckInTransaction(cancelledState);
    const cancelledRes = await callComplete(MISSION_ID, {
      latitude: 39.777442,
      longitude: 30.515249,
      accuracy: CHECK_IN_ACCURACY_GOOD,
    });
    expect(cancelledRes.status).toBe(409);
    expect((await cancelledRes.json()).error.code).toBe("MISSION_SESSION_CANCELLED");

    const completedState = buildCheckInState({
      sessions: [],
      latestSession: { status: "COMPLETED", missionId: MISSION_ID },
    });
    setupCheckInTransaction(completedState);
    const completedRes = await callComplete(MISSION_ID, {
      latitude: 39.777442,
      longitude: 30.515249,
      accuracy: CHECK_IN_ACCURACY_GOOD,
    });
    expect(completedRes.status).toBe(409);
    expect((await completedRes.json()).error.code).toBe("MISSION_SESSION_COMPLETED");
  });

  it("rejects an ACTIVE session that belongs to a different mission", async () => {
    const active = buildCheckInState();
    const state = buildCheckInState({
      sessions: [{ ...active.sessions[0], missionId: "99999999-9999-4999-8999-999999999999" }],
    });
    setupCheckInTransaction(state);

    const res = await callComplete(MISSION_ID, {
      latitude: 39.777442,
      longitude: 30.515249,
      accuracy: CHECK_IN_ACCURACY_GOOD,
    });
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("MISSION_SESSION_CANCELLED");
    expect(state.insertedCompletions).toHaveLength(0);
  });

  it("rejects legacy territoryId-only completion for CHECK_IN without GPS", async () => {
    const state = buildCheckInState();
    setupCheckInTransaction(state);

    const res = await callComplete(MISSION_ID, { territoryId: TERRITORY_ID });
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe("LOCATION_REQUIRED");
    expect(state.insertedCompletions).toHaveLength(0);
  });

  it("rejects GPS accuracy worse than 60m even at the target", async () => {
    const state = buildCheckInState();
    setupCheckInTransaction(state);

    const res = await callComplete(MISSION_ID, {
      latitude: 39.777442,
      longitude: 30.515249,
      accuracy: CHECK_IN_ACCURACY_BAD,
    });
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe("LOCATION_ACCURACY_TOO_LOW");
    expect(state.insertedCompletions).toHaveLength(0);
    expect(state.sessions[0].status).toBe("ACTIVE");
  });

  it("rejects coordinates outside the 50m check-in radius", async () => {
    const state = buildCheckInState();
    setupCheckInTransaction(state);

    const res = await callComplete(MISSION_ID, {
      latitude: 39.787442,
      longitude: 30.515249,
      accuracy: CHECK_IN_ACCURACY_GOOD,
    });
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe("OUT_OF_RANGE");
    expect(json.error.details.distanceMeters).toBeGreaterThan(50);
    expect(state.insertedCompletions).toHaveLength(0);
    expect(state.sessions[0].status).toBe("ACTIVE");
  });

  it("completes and marks the session COMPLETED with verified location persisted", async () => {
    const state = buildCheckInState();
    setupCheckInTransaction(state);

    const res = await callComplete(MISSION_ID, {
      latitude: 39.777642,
      longitude: 30.515349,
      accuracy: CHECK_IN_ACCURACY_GOOD,
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toMatchObject({
      success: true,
      mission: { id: MISSION_ID, title: "Adalar Sinyal Noktası" },
      rewards: { xp: 120, influence: 170 },
      session: { id: "checkin-session-1", status: "COMPLETED" },
    });
    expect(state.insertedCompletions).toHaveLength(1);
    expect(state.sessions[0]).toMatchObject({
      status: "COMPLETED",
      lastLatitude: 39.777642,
      lastLongitude: 30.515349,
      lastAccuracyMeters: CHECK_IN_ACCURACY_GOOD,
    });
    expect(state.sessions[0].completedAt).toBeTruthy();
    expect(state.sessions[0].lastLocationAt).toBeTruthy();
    expect(state.updatedSessions).toHaveLength(1);

    const activityTypes = state.insertedActivities.map((a) => a.type);
    expect(activityTypes).toContain("MISSION_COMPLETED");
  });
});
