import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MapWorkspace } from "@/components/map/map-workspace";
import { Skeleton } from "@/components/ui/skeleton";
import { ACTIVE_CITY } from "@/lib/city-config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getProfileByAuthUserId } from "@/server/services/profile.service";
import { getTerritoriesListForViewer } from "@/server/services/territory.service";

export const metadata: Metadata = {
  title: "Live Map | CityRush",
  description: `${ACTIVE_CITY.city} H3 territory haritası ve bölge kontrol merkezi.`,
};

function MapLoadingSkeleton() {
  return (
    <div className="flex h-full w-full bg-background">
      <div className="flex-1 p-4">
        <Skeleton className="h-full w-full rounded-md" />
      </div>
      <div className="hidden lg:block w-[400px] border-l border-border p-5 space-y-4">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    </div>
  );
}

async function MapContent() {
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

  const territories = await getTerritoriesListForViewer(profile.id);

  return (
    <MapWorkspace
      initialData={{
        territories,
        viewerProfileId: profile.id,
      }}
    />
  );
}

export default function MapPage() {
  return (
    <Suspense fallback={<MapLoadingSkeleton />}>
      <MapContent />
    </Suspense>
  );
}
