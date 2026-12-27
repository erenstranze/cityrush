import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PLAYER_PROGRESS_RESET_ENV,
  assertPlayerProgressResetRequested,
  assertResetConfirmation,
  assertResettableRealAccount,
  confirmationTokenForUsername,
} from "@/lib/account-reset";

const serviceSource = readFileSync(
  "src/server/services/account-reset.service.ts",
  "utf8",
);
const scriptSource = readFileSync(
  "src/db/reset-player-progress.ts",
  "utf8",
);
const seedSource = readFileSync("src/db/seed.ts", "utf8");

describe("player progress reset authorization", () => {
  it("does nothing unless --apply and the explicit env gate are present", () => {
    expect(() =>
      assertPlayerProgressResetRequested({ apply: false, env: {} }),
    ).toThrow(/not applied/i);
    expect(() =>
      assertPlayerProgressResetRequested({
        apply: true,
        env: {},
      }),
    ).toThrow(new RegExp(PLAYER_PROGRESS_RESET_ENV));
    expect(() =>
      assertPlayerProgressResetRequested({
        apply: true,
        env: { [PLAYER_PROGRESS_RESET_ENV]: "false" },
      }),
    ).toThrow(/ALLOW_PLAYER_PROGRESS_RESET/);
    expect(() =>
      assertPlayerProgressResetRequested({
        apply: true,
        env: { [PLAYER_PROGRESS_RESET_ENV]: "true" },
      }),
    ).not.toThrow();
  });

  it("requires the exact per-username confirmation token", () => {
    expect(confirmationTokenForUsername("erenstraze")).toBe(
      "RESET:erenstraze",
    );
    expect(() =>
      assertResetConfirmation({
        targetUsername: "erenstraze",
        confirmation: "erenstraze",
      }),
    ).toThrow(/RESET:erenstraze/);
    expect(() =>
      assertResetConfirmation({
        targetUsername: "erenstraze",
        confirmation: null,
      }),
    ).toThrow();
    expect(() =>
      assertResetConfirmation({
        targetUsername: "erenstraze",
        confirmation: "RESET:erenstraze",
      }),
    ).not.toThrow();
  });

  it("only accepts a real auth-backed profile, never demo or orphan accounts", () => {
    expect(() => assertResettableRealAccount(null)).toThrow(/not found/i);
    expect(() =>
      assertResettableRealAccount({
        id: "demo-id",
        username: "demo_player_01",
        displayName: "Mert Kaya",
        isDemo: true,
        authUserId: null,
      }),
    ).toThrow(/only real authenticated/i);
    expect(() =>
      assertResettableRealAccount({
        id: "orphan-id",
        username: "orphan",
        displayName: "Orphan",
        isDemo: false,
        authUserId: null,
      }),
    ).toThrow(/only real authenticated/i);
    expect(() =>
      assertResettableRealAccount({
        id: "eren-id",
        username: "erenstraze",
        displayName: "Eren",
        isDemo: false,
        authUserId: "auth-eren-id",
      }),
    ).not.toThrow();
  });

  it("is exposed only through the guarded CLI, not a public reset route", () => {
    expect(existsSync("src/app/api/reset")).toBe(false);
    expect(existsSync("src/app/(app)/reset")).toBe(false);
    expect(existsSync("src/app/reset")).toBe(false);
    expect(scriptSource).toContain("assertPlayerProgressResetRequested");
    expect(scriptSource).toContain("assertResettableRealAccount");
    expect(scriptSource).toContain("assertResetConfirmation");
    expect(scriptSource).not.toMatch(/NextResponse|export async function (GET|POST)/);
  });
});

describe("player progress reset target isolation", () => {
  it("scopes every delete and the progress update to the target profile id", () => {
    expect(serviceSource).toMatch(
      /delete\(missionCompletions\)[\s\S]*?\.where\(eq\(missionCompletions\.userId, targetId\)\)/,
    );
    expect(serviceSource).toMatch(
      /delete\(missionSessions\)[\s\S]*?\.where\(eq\(missionSessions\.userId, targetId\)\)/,
    );
    expect(serviceSource).toMatch(
      /delete\(territoryInfluences\)[\s\S]*?\.where\(eq\(territoryInfluences\.userId, targetId\)\)/,
    );
    expect(serviceSource).toMatch(
      /delete\(activityEvents\)[\s\S]*?\.where\(eq\(activityEvents\.actorId, targetId\)\)/,
    );
    expect(serviceSource).toMatch(
      /delete\(notifications\)[\s\S]*?\.where\(eq\(notifications\.userId, targetId\)\)/,
    );
    expect(serviceSource).toMatch(
      /update\(profiles\)[\s\S]*?set\(\{ xp: 0, level: 1, updatedAt: now \}\)[\s\S]*?\.where\(eq\(profiles\.id, targetId\)\)/,
    );
  });

  it("keeps the profile identity and never deletes profiles or non-target users", () => {
    expect(serviceSource).not.toMatch(/delete\(profiles\)/);
    expect(serviceSource).not.toMatch(/delete\(territories\)/);
    expect(serviceSource).not.toContain("delete(users)");
    expect(serviceSource).toContain("assertResettableRealAccount(target)");
    expect(serviceSource).not.toMatch(
      /delete\([a-zA-Z]+\)\.where\((?!.*targetId)/,
    );
  });

  it("re-evaluates ownership only for territories affected by the target", () => {
    expect(serviceSource).toContain("affectedTerritoryIds");
    expect(serviceSource).toContain("eq(territoryInfluences.userId, targetId)");
    expect(serviceSource).toContain("eq(territories.ownerId, targetId)");
    expect(serviceSource).toContain("resolveTerritoryOwnership");
    expect(serviceSource).toContain("inArray(territories.id, affectedTerritoryIds)");
  });

  it("keeps the city seed reset disabled", () => {
    expect(seedSource).toContain('process.argv.includes("--reset")');
    expect(seedSource).toContain("Reset is disabled");
  });
});
