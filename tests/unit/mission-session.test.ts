import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  missionCompletions,
  missionSessions,
  missions,
  profiles,
  territories,
} from "@/db/schema";

const mockAuthGetUser = vi.fn();
const mockGetProfileByAuthUserId = vi.fn();
const mockTransaction = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      getUser: mockAuthGetUser,
    },
  })),
}));

vi.mock("@/server/services/profile.service", () => ({
  getProfileByAuthUserId: (authUserId: string) =>
    mockGetProfileByAuthUserId(authUserId),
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

import { POST as startMissionRoute } from "@/app/api/missions/[missionId]/start/route";
import { GameServiceError } from "@/server/services/errors";
import { CHECK_IN_RADIUS_METERS } from "@/lib/game-rules";
import {
  MISSION_SESSION_DURATION_MS,
  startMissionSession,
} from "@/server/services/mission.service";

const TERRITORY_ID = "11111111-1111-4111-8111-111111111111";
const MISSION_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_MISSION_ID = "66666666-6666-4666-8666-666666666666";
const AHMET_PROFILE_ID = "33333333-3333-4333-8333-333333333333";
const AHMET_AUTH_ID = "44444444-4444-4444-8444-444444444444";

type SessionRow = typeof missionSessions.$inferSelect;

interface FakeSessionState {
  profile: typeof profiles.$inferSelect | null;
  mission: typeof missions.$inferSelect | null;
  territory: typeof territories.$inferSelect | null;
  latestCompletion: { id: string; completedAt: Date } | null;
  sessions: SessionRow[];
  insertedSessions: SessionRow[];
  updatedSessions: Array<{ id: string; status: string }>;
}

function createFakeTx(state: FakeSessionState) {
  const resolveSelect = (table: unknown): unknown[] => {
    if (table === profiles) return state.profile ? [state.profile] : [];
    if (table === missions) return state.mission ? [state.mission] : [];
    if (table === territories) return state.territory ? [state.territory] : [];
    if (table === missionCompletions) {
      return state.latestCompletion ? [state.latestCompletion] : [];
    }
    if (table === missionSessions) {
      return state.sessions.filter((session) => session.status === "ACTIVE");
    }
    return [];
  };

  return {
    select() {
      let table: unknown;
      const chain = {
        from(t: unknown) {
          table = t;
          return chain;
        },
        where() {
          return chain;
        },
        for() {
          return chain;
        },
        orderBy() {
          return chain;
        },
        limit: async () => resolveSelect(table),
      };
      return chain;
    },
    update(table: unknown) {
      return {
        set(values: Partial<SessionRow>) {
          return {
            where: async () => {
              if (table !== missionSessions) return;
              for (const session of state.sessions) {
                if (session.status === "ACTIVE") {
                  Object.assign(session, values);
                  state.updatedSessions.push({
                    id: session.id,
                    status: session.status,
                  });
                }
              }
            },
          };
        },
      };
    },
    insert(table: unknown) {
      return {
        values(values: Record<string, unknown>) {
          return {
            returning: async () => {
              if (table !== missionSessions) return [values];
              const row = {
                id: `session-${state.sessions.length + 1}`,
                completedAt: null,
                lastLatitude: null,
                lastLongitude: null,
                lastAccuracyMeters: null,
                lastLocationAt: null,
                ...values,
              } as SessionRow;
              state.sessions.push(row);
              state.insertedSessions.push(row);
              return [row];
            },
          };
        },
      };
    },
  };
}

function buildBaseState(
  overrides: Partial<FakeSessionState> = {},
): FakeSessionState {
  const now = new Date();
  return {
    profile: {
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
    mission: {
      id: MISSION_ID,
      slug: "eskisehir-adalar-checkin",
      territoryId: TERRITORY_ID,
      title: "Adalar Sinyal Noktası",
      description: "Adalar çevresindeki kontrol noktasını doğrula.",
      category: "CHECK_IN",
      xpReward: 120,
      influenceReward: 170,
      isRepeatable: false,
      cooldownMinutes: null,
      isActive: true,
      createdAt: now,
    },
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
      radiusMeters: 550,
      difficulty: "HARD",
      captureThreshold: 300,
      ownerId: null,
      ownerInfluence: 0,
      capturedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    latestCompletion: null,
    sessions: [],
    insertedSessions: [],
    updatedSessions: [],
    ...overrides,
  };
}

function buildSessionRow(
  overrides: Partial<SessionRow> = {},
): SessionRow {
  const now = new Date();
  return {
    id: "existing-session",
    userId: AHMET_PROFILE_ID,
    missionId: MISSION_ID,
    territoryId: TERRITORY_ID,
    status: "ACTIVE",
    startedAt: new Date(now.getTime() - 5 * 60_000),
    expiresAt: new Date(now.getTime() + 25 * 60_000),
    completedAt: null,
    lastLatitude: null,
    lastLongitude: null,
    lastAccuracyMeters: null,
    lastLocationAt: null,
    ...overrides,
  };
}

function setupTransaction(state: FakeSessionState) {
  mockTransaction.mockImplementation(async (callback) =>
    callback(createFakeTx(state)),
  );
}

function callStartRoute(missionId: string, body?: unknown) {
  return startMissionRoute(
    new Request(`http://localhost/api/missions/${missionId}/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    { params: Promise.resolve({ missionId }) },
  );
}

function resetTestMocks() {
  vi.clearAllMocks();
  mockAuthGetUser.mockReset();
  mockGetProfileByAuthUserId.mockReset();
  mockTransaction.mockReset();
}

describe("startMissionSession", () => {
  beforeEach(resetTestMocks);

  it("starts a CHECK_IN mission with a 30 minute ACTIVE session and server-owned target", async () => {
    const state = buildBaseState();
    setupTransaction(state);

    const before = Date.now();
    const result = await startMissionSession(AHMET_PROFILE_ID, MISSION_ID);
    const after = Date.now();

    expect(result.session).toMatchObject({
      missionId: MISSION_ID,
      territoryId: TERRITORY_ID,
      status: "ACTIVE",
    });
    expect(result.mission).toMatchObject({
      id: MISSION_ID,
      slug: "eskisehir-adalar-checkin",
      category: "CHECK_IN",
      territoryId: TERRITORY_ID,
      territorySlug: "eskisehir-adalar",
      territoryName: "Adalar",
      xpReward: 120,
      influenceReward: 170,
    });
    expect(result.territory).toMatchObject({
      id: TERRITORY_ID,
      slug: "eskisehir-adalar",
      name: "Adalar",
      centerLat: 39.777442,
      centerLng: 30.515249,
    });
    expect(result.target).toEqual({
      latitude: 39.777442,
      longitude: 30.515249,
      radiusMeters: CHECK_IN_RADIUS_METERS,
    });

    const startedAt = new Date(result.session.startedAt).getTime();
    const expiresAt = new Date(result.session.expiresAt).getTime();
    expect(expiresAt - startedAt).toBe(MISSION_SESSION_DURATION_MS);
    expect(startedAt).toBeGreaterThanOrEqual(before);
    expect(startedAt).toBeLessThanOrEqual(after);

    expect(state.insertedSessions).toHaveLength(1);
    expect(state.insertedSessions[0]).toMatchObject({
      userId: AHMET_PROFILE_ID,
      missionId: MISSION_ID,
      territoryId: TERRITORY_ID,
      status: "ACTIVE",
    });
    expect(
      state.sessions.filter((session) => session.status === "ACTIVE"),
    ).toHaveLength(1);
  });

  it("rejects an inactive mission", async () => {
    const base = buildBaseState();
    const state = buildBaseState({
      mission: { ...base.mission!, isActive: false },
    });
    setupTransaction(state);

    await expect(
      startMissionSession(AHMET_PROFILE_ID, MISSION_ID),
    ).rejects.toMatchObject({
      name: "GameServiceError",
      code: "MISSION_INACTIVE",
      status: 409,
    });
    expect(state.insertedSessions).toHaveLength(0);
  });

  it("rejects a non-CHECK_IN mission", async () => {
    const base = buildBaseState();
    const state = buildBaseState({
      mission: { ...base.mission!, category: "EXPLORE" },
    });
    setupTransaction(state);

    await expect(
      startMissionSession(AHMET_PROFILE_ID, MISSION_ID),
    ).rejects.toMatchObject({
      code: "MISSION_NOT_CHECK_IN",
      status: 400,
    });
    expect(state.insertedSessions).toHaveLength(0);
  });

  it("rejects when the mission territory is outside the active city", async () => {
    const base = buildBaseState();
    const state = buildBaseState({
      territory: { ...base.territory!, cityKey: "istanbul" },
    });
    setupTransaction(state);

    await expect(
      startMissionSession(AHMET_PROFILE_ID, MISSION_ID),
    ).rejects.toMatchObject({ code: "TERRITORY_NOT_FOUND", status: 404 });
    expect(state.insertedSessions).toHaveLength(0);
  });

  it("rejects missing profile and mission records", async () => {
    const noProfile = buildBaseState({ profile: null });
    setupTransaction(noProfile);
    await expect(
      startMissionSession(AHMET_PROFILE_ID, MISSION_ID),
    ).rejects.toMatchObject({ code: "PROFILE_NOT_FOUND", status: 404 });

    const noMission = buildBaseState({ mission: null });
    setupTransaction(noMission);
    await expect(
      startMissionSession(AHMET_PROFILE_ID, MISSION_ID),
    ).rejects.toMatchObject({ code: "MISSION_NOT_FOUND", status: 404 });
  });

  it("returns the existing ACTIVE session when the same mission is started again", async () => {
    const existing = buildSessionRow({ id: "same-mission-session" });
    const state = buildBaseState({ sessions: [existing] });
    setupTransaction(state);

    const result = await startMissionSession(AHMET_PROFILE_ID, MISSION_ID);

    expect(result.session.id).toBe("same-mission-session");
    expect(result.session.status).toBe("ACTIVE");
    expect(state.insertedSessions).toHaveLength(0);
    expect(state.updatedSessions).toHaveLength(0);
  });

  it("cancels a different mission's ACTIVE session and creates a new one", async () => {
    const base = buildBaseState();
    const otherMission = {
      ...base.mission!,
      id: OTHER_MISSION_ID,
      slug: "eskisehir-odunpazari-checkin",
      title: "Odunpazarı Sinyal Noktası",
    };
    const oldSession = buildSessionRow({
      id: "old-mission-session",
      missionId: MISSION_ID,
    });
    const state = buildBaseState({
      mission: otherMission,
      sessions: [oldSession],
    });
    setupTransaction(state);

    const result = await startMissionSession(
      AHMET_PROFILE_ID,
      OTHER_MISSION_ID,
    );

    expect(result.session.missionId).toBe(OTHER_MISSION_ID);
    expect(result.session.id).not.toBe("old-mission-session");
    expect(state.updatedSessions).toEqual([
      { id: "old-mission-session", status: "CANCELLED" },
    ]);
    expect(state.sessions.find((s) => s.id === "old-mission-session")?.status).toBe(
      "CANCELLED",
    );
    expect(
      state.sessions.filter((session) => session.status === "ACTIVE"),
    ).toHaveLength(1);
    expect(state.insertedSessions).toHaveLength(1);
  });

  it("marks an expired ACTIVE session EXPIRED and creates a new session", async () => {
    const expired = buildSessionRow({
      id: "expired-session",
      missionId: MISSION_ID,
      expiresAt: new Date(Date.now() - 60_000),
    });
    const state = buildBaseState({ sessions: [expired] });
    setupTransaction(state);

    const result = await startMissionSession(AHMET_PROFILE_ID, MISSION_ID);

    expect(result.session.id).not.toBe("expired-session");
    expect(result.session.status).toBe("ACTIVE");
    expect(state.updatedSessions).toEqual([
      { id: "expired-session", status: "EXPIRED" },
    ]);
    expect(state.sessions.find((s) => s.id === "expired-session")?.status).toBe(
      "EXPIRED",
    );
    expect(
      state.sessions.filter((session) => session.status === "ACTIVE"),
    ).toHaveLength(1);
    expect(state.insertedSessions).toHaveLength(1);
  });

  it("rejects already completed one-shot missions", async () => {
    const state = buildBaseState({
      latestCompletion: { id: "completion-1", completedAt: new Date() },
    });
    setupTransaction(state);

    await expect(
      startMissionSession(AHMET_PROFILE_ID, MISSION_ID),
    ).rejects.toMatchObject({
      code: "MISSION_ALREADY_COMPLETED",
      status: 409,
    });
    expect(state.insertedSessions).toHaveLength(0);
  });

  it("rejects repeatable missions that are still in cooldown", async () => {
    const base = buildBaseState();
    const state = buildBaseState({
      mission: {
        ...base.mission!,
        isRepeatable: true,
        cooldownMinutes: 15,
      },
      latestCompletion: {
        id: "completion-2",
        completedAt: new Date(Date.now() - 2 * 60_000),
      },
    });
    setupTransaction(state);

    await expect(
      startMissionSession(AHMET_PROFILE_ID, MISSION_ID),
    ).rejects.toMatchObject({ code: "MISSION_COOLDOWN", status: 409 });
    expect(state.insertedSessions).toHaveLength(0);
  });

  it("allows a repeatable mission after its cooldown has elapsed", async () => {
    const base = buildBaseState();
    const state = buildBaseState({
      mission: {
        ...base.mission!,
        isRepeatable: true,
        cooldownMinutes: 15,
      },
      latestCompletion: {
        id: "completion-3",
        completedAt: new Date(Date.now() - 20 * 60_000),
      },
    });
    setupTransaction(state);

    const result = await startMissionSession(AHMET_PROFILE_ID, MISSION_ID);
    expect(result.session.status).toBe("ACTIVE");
    expect(state.insertedSessions).toHaveLength(1);
  });

  it("throws GameServiceError for cooldown with nextAvailableAt details", async () => {
    const completedAt = new Date(Date.now() - 2 * 60_000);
    const base = buildBaseState();
    const state = buildBaseState({
      mission: {
        ...base.mission!,
        isRepeatable: true,
        cooldownMinutes: 15,
      },
      latestCompletion: { id: "completion-4", completedAt },
    });
    setupTransaction(state);

    try {
      await startMissionSession(AHMET_PROFILE_ID, MISSION_ID);
      throw new Error("Expected startMissionSession to reject");
    } catch (error) {
      expect(error).toBeInstanceOf(GameServiceError);
      const serviceError = error as GameServiceError;
      expect(serviceError.code).toBe("MISSION_COOLDOWN");
      expect(serviceError.details?.nextAvailableAt).toBe(
        new Date(completedAt.getTime() + 15 * 60_000).toISOString(),
      );
    }
  });
});

describe("POST /api/missions/[missionId]/start", () => {
  beforeEach(resetTestMocks);

  it("returns 401 when unauthenticated", async () => {
    mockAuthGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const response = await callStartRoute(MISSION_ID);
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("UNAUTHENTICATED");
  });

  it("returns 400 for an invalid mission id", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: { id: AHMET_AUTH_ID } },
      error: null,
    });

    const response = await callStartRoute("not-a-uuid");
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("INVALID_REQUEST");
    expect(mockGetProfileByAuthUserId).not.toHaveBeenCalled();
  });

  it("returns 404 when the authenticated user has no profile", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: { id: AHMET_AUTH_ID } },
      error: null,
    });
    mockGetProfileByAuthUserId.mockResolvedValue(null);

    const response = await callStartRoute(MISSION_ID);
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe("PROFILE_NOT_FOUND");
  });

  it("starts the session and returns the server-owned target even if the client sends fake target data", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: { id: AHMET_AUTH_ID } },
      error: null,
    });
    mockGetProfileByAuthUserId.mockResolvedValue({ id: AHMET_PROFILE_ID });

    const state = buildBaseState();
    setupTransaction(state);

    const response = await callStartRoute(MISSION_ID, {
      targetLatitude: 0,
      targetLongitude: 0,
      radiusMeters: 9999,
    });

    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.session).toMatchObject({
      missionId: MISSION_ID,
      status: "ACTIVE",
    });
    expect(json.target).toEqual({
      latitude: 39.777442,
      longitude: 30.515249,
      radiusMeters: CHECK_IN_RADIUS_METERS,
    });
    expect(state.insertedSessions).toHaveLength(1);
  });

  it("maps GameServiceError to its HTTP status and error code", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: { id: AHMET_AUTH_ID } },
      error: null,
    });
    mockGetProfileByAuthUserId.mockResolvedValue({ id: AHMET_PROFILE_ID });

    const base = buildBaseState();
    const state = buildBaseState({
      mission: { ...base.mission!, isActive: false },
    });
    setupTransaction(state);

    const response = await callStartRoute(MISSION_ID);
    expect(response.status).toBe(409);
    expect((await response.json()).error.code).toBe("MISSION_INACTIVE");
  });

  it("returns 500 without leaking internal error details", async () => {
    mockAuthGetUser.mockResolvedValue({
      data: { user: { id: AHMET_AUTH_ID } },
      error: null,
    });
    mockGetProfileByAuthUserId.mockResolvedValue({ id: AHMET_PROFILE_ID });
    mockTransaction.mockRejectedValue(
      new Error("FATAL: password authentication failed for postgres"),
    );

    const response = await callStartRoute(MISSION_ID);
    expect(response.status).toBe(500);
    const json = await response.json();
    expect(json.error.code).toBe("INTERNAL_ERROR");
    expect(JSON.stringify(json)).not.toContain("postgres");
    expect(JSON.stringify(json)).not.toContain("FATAL");
  });
});
