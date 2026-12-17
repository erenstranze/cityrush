import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const base = readFileSync("supabase/migrations/0002_rls_policies.sql", "utf8");
const hardening = readFileSync("supabase/migrations/0004_profile_column_security.sql", "utf8");

describe("public data access policies", () => {
  it("limits notifications to the authenticated recipient", () => {
    expect(hardening).toMatch(/CREATE POLICY "notifications_select_own"[\s\S]*?USING \(public\.cityrush_is_profile_owner\(user_id\)\)/i);
    expect(base).not.toMatch(/notifications[\s\S]{0,100}USING \(true\)/i);
  });

  it("maps profile ids back to the authenticated Supabase user for private rows", () => {
    expect(hardening).toMatch(/public\.profiles\.auth_user_id = auth\.uid\(\)/i);
    expect(hardening).toMatch(/CREATE POLICY "mission_completions_select_own"[\s\S]*?cityrush_is_profile_owner\(user_id\)/i);
  });

  it("keeps profile auth ids out of raw realtime change payloads", () => {
    expect(hardening).toMatch(/ALTER PUBLICATION supabase_realtime DROP TABLE public\.profiles/i);
  });

  it("grants feed, leaderboard and map reads while leaving private rows RLS-scoped", () => {
    expect(hardening).toMatch(/GRANT SELECT ON TABLE[\s\S]*?public\.activity_events[\s\S]*?TO anon, authenticated/i);
    expect(hardening).toMatch(/GRANT SELECT ON TABLE[\s\S]*?public\.notifications[\s\S]*?TO authenticated/i);
    expect(hardening).toMatch(/REVOKE ALL ON TABLE public\.mission_completions, public\.notifications FROM anon/i);
  });

  it("does not expose the auth user id through public profile reads", () => {
    expect(hardening).toMatch(/REVOKE SELECT ON TABLE public\.profiles FROM anon, authenticated/i);
    expect(hardening).toMatch(/GRANT SELECT \([\s\S]*?id, username, display_name[\s\S]*?\) ON TABLE public\.profiles/i);
    const profileGrant = hardening.match(/GRANT SELECT \(([\s\S]*?)\) ON TABLE public\.profiles/i)?.[1] ?? "";
    expect(profileGrant).not.toMatch(/auth_user_id/i);
  });
});
