import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  DashboardOverview,
  selectDashboardGoal,
} from "@/components/dashboard/dashboard-overview";
import { Skeleton } from "@/components/ui/skeleton";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getLeaderboard } from "@/server/services/leaderboard.service";
import { getActiveMissionsForPlayer } from "@/server/services/mission.service";
import { getProfileByAuthUserId } from "@/server/services/profile.service";
import { getTerritoryDetailBySlug } from "@/server/services/territory.service";

export const metadata: Metadata = {
  title: "Dashboard | CityRush",
};

function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-6 sm:space-y-8" role="status" aria-label="Dashboard yükleniyor">
      <div className="flex flex-col gap-5 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-10 w-72 max-w-full" />
        </div>
        <div className="w-full space-y-2 sm:w-64">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-2 w-full" />
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-12 xl:gap-8">
        <Skeleton className="h-80 rounded-xl xl:col-span-7" />
        <div className="space-y-6 xl:col-span-5">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      </div>
      <span className="sr-only">Yükleniyor…</span>
    </div>
  );
}

async function DashboardContent() {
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

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
