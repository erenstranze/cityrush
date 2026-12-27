import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const dashboardPage = readFileSync(
  "src/app/(app)/dashboard/page.tsx",
  "utf8",
);
const leaderboardPage = readFileSync(
  "src/app/(app)/leaderboard/page.tsx",
  "utf8",
);
const appShell = readFileSync("src/components/layout/app-shell.tsx", "utf8");
const supabaseServer = readFileSync("src/lib/supabase/server.ts", "utf8");

describe("dashboard instant navigation", () => {
  it("provides a route loading boundary below the shared app layout", () => {
    expect(existsSync("src/app/(app)/loading.tsx")).toBe(true);
    const loadingSource = readFileSync("src/app/(app)/loading.tsx", "utf8");
    expect(loadingSource).toContain("Yükleniyor");
  });

  it("wraps async dashboard and leaderboard content in Suspense", () => {
    expect(dashboardPage).toContain("<Suspense");
    expect(dashboardPage).toContain("DashboardSkeleton");
    expect(dashboardPage).toContain("<DashboardContent />");
    expect(leaderboardPage).toContain("<Suspense");
    expect(leaderboardPage).toContain("LeaderboardSkeleton");
    expect(leaderboardPage).toContain("<LeaderboardContent />");
  });

  it("excludes auth/session reads from prerenders with io() before cookies()", () => {
    expect(supabaseServer).toContain('import { io } from "next/cache"');
    expect(supabaseServer.indexOf("await io()")).toBeGreaterThan(-1);
    expect(supabaseServer.indexOf("await io()")).toBeLessThan(
      supabaseServer.indexOf("await cookies()"),
    );
  });

  it("links desktop sidebar, logo, and mobile navigation directly to /dashboard", () => {
    expect(appShell).toContain('{ href: "/dashboard"');
    const dashboardLinks = appShell.match(/href="\/dashboard"/g) ?? [];
    // Desktop logo and mobile header logo plus the nav item array entry.
    expect(dashboardLinks.length).toBe(2);
    expect(appShell).toContain('{ href: "/dashboard", label: "Dashboard"');
    expect(appShell).toMatch(/<nav[\s\S]*aria-label="Mobil navigasyon"/);
    expect(appShell).toContain("NAV_ITEMS.map");
  });
});
