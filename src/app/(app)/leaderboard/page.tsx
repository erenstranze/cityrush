import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LeaderboardTable } from "@/components/leaderboard/leaderboard-table";
import { Skeleton } from "@/components/ui/skeleton";
import { ACTIVE_CITY } from "@/lib/city-config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getProfileByAuthUserId } from "@/server/services/profile.service";

export const metadata: Metadata = {
  title: "Leaderboard | CityRush",
};

function LeaderboardSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Sıralama yükleniyor">
      <div className="space-y-2">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-9 w-64 max-w-full" />
      </div>
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-80 w-full rounded-xl" />
      <span className="sr-only">Yükleniyor…</span>
    </div>
  );
}

async function LeaderboardContent() {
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

  return (
    <div className="space-y-5">
      <header className="border-l-4 border-territory-rival pl-4">
        <p className="game-section-label">Topluluk · {ACTIVE_CITY.city}</p>
        <h1 className="text-3xl font-bold tracking-tight">Pilot sıralaması</h1>
      </header>
      <LeaderboardTable initialProfileId={profile.id} />
    </div>
  );
}

export default function LeaderboardPage() {
  return (
    <Suspense fallback={<LeaderboardSkeleton />}>
      <LeaderboardContent />
    </Suspense>
  );
}
