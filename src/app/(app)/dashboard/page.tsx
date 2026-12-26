import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  DashboardOverview,
  selectDashboardGoal,
} from "@/components/dashboard/dashboard-overview";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getLeaderboard } from "@/server/services/leaderboard.service";
import { getActiveMissionsForPlayer } from "@/server/services/mission.service";
import { getProfileByAuthUserId } from "@/server/services/profile.service";
import { getTerritoryDetailBySlug } from "@/server/services/territory.service";

export const metadata: Metadata = {
  title: "Dashboard | CityRush",
};

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await getProfileByAuthUserId(user.id);
  if (!profile) {
    redirect("/login");
  }

  const [leaderboard, missions] = await Promise.all([
    getLeaderboard("all", profile.id),
    getActiveMissionsForPlayer(profile.id),
  ]);

  const goal = selectDashboardGoal(missions);
  const focusSlug = goal?.territorySlug ?? missions[0]?.territorySlug;
  const activeTerritory = focusSlug
    ? await getTerritoryDetailBySlug(focusSlug, profile.id)
    : null;

  return (
    <DashboardOverview
      profile={profile}
      leaderboard={leaderboard}
      missions={missions}
      activeTerritory={activeTerritory}
    />
  );
}
