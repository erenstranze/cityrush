import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { MissionDetailView } from "@/components/missions/mission-detail-view";
import { Skeleton } from "@/components/ui/skeleton";
import { missionIdParamSchema } from "@/lib/validations/mission";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getMissionDetailForPlayer } from "@/server/services/mission.service";
import { getProfileByAuthUserId } from "@/server/services/profile.service";

export const metadata: Metadata = {
  title: "Mission Detail | CityRush",
};

function MissionDetailSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Skeleton className="h-10 w-28" />
      <div className="space-y-3 border-l-4 border-border pl-4">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-10 w-full max-w-lg" />
        <Skeleton className="h-5 w-full max-w-2xl" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
      <Skeleton className="h-56 w-full" />
    </div>
  );
}

async function MissionDetailContent({
  params,
}: {
  params: Promise<{ missionId: string }>;
}) {
  const rawParams = await params;
  const parsedParams = missionIdParamSchema.safeParse(rawParams);
  if (!parsedParams.success) {
    notFound();
  }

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

  const detail = await getMissionDetailForPlayer(
    profile.id,
    parsedParams.data.missionId,
  );
  if (!detail) {
    notFound();
  }

  return <MissionDetailView detail={detail} />;
}

export default function MissionDetailPage({
  params,
}: {
  params: Promise<{ missionId: string }>;
}) {
  return (
    <Suspense fallback={<MissionDetailSkeleton />}>
      <MissionDetailContent params={params} />
    </Suspense>
  );
}
