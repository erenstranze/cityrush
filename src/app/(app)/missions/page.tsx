import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MissionsEnginePreview } from "@/components/missions/missions-engine-preview";
import { Skeleton } from "@/components/ui/skeleton";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getActiveMissionsForPlayer } from "@/server/services/mission.service";
import { getProfileByAuthUserId } from "@/server/services/profile.service";
import { ACTIVE_CITY } from "@/lib/city-config";

export const metadata: Metadata = {
  title: "Missions | CityRush",
};

async function MissionsContent() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await getProfileByAuthUserId(user.id);
  if (!profile) {
    redirect("/dashboard");
  }

  const missions = await getActiveMissionsForPlayer(profile.id);

  return <MissionsEnginePreview initialMissions={missions} />;
}

export default function MissionsPage() {
  return (
    <div className="space-y-5">
      <header className="border-l-4 border-telemetry-xp pl-4">
        <p className="game-section-label">{ACTIVE_CITY.city} · Görevler</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Saha görevleri</h1>
        <p className="mt-1 text-base text-muted-foreground">Sıradaki hamleni seç. XP ve Influence kazan.</p>
      </header>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <MissionsContent />
      </Suspense>
    </div>
  );
}
