import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LeaderboardTable } from "@/components/leaderboard/leaderboard-table";
import { ACTIVE_CITY } from "@/lib/city-config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getProfileByAuthUserId } from "@/server/services/profile.service";

export const metadata: Metadata = {
  title: "Leaderboard | CityRush",
};

export default async function LeaderboardPage() {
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
