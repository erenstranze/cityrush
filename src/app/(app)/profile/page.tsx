import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProfileEditor } from "@/components/profile/profile-editor";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getLeaderboard,
  getOwnedTerritoryCount,
} from "@/server/services/leaderboard.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getProfileByAuthUserId } from "@/server/services/profile.service";

export const metadata: Metadata = {
  title: "Profil | CityRush",
};

function ProfileSkeleton() {
  return (
    <div className="space-y-5">
      <div className="space-y-2 border-b border-border pb-4">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-9 w-52" />
      </div>
      <div className="grid gap-6 xl:grid-cols-12">
        <Skeleton className="h-[420px] rounded-xl xl:col-span-7" />
        <Skeleton className="h-[460px] rounded-xl xl:col-span-5" />
      </div>
    </div>
  );
}

async function ProfileContent() {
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

  const [leaderboard, ownedTerritoryCount] = await Promise.all([
    getLeaderboard("all", profile.id),
    getOwnedTerritoryCount(profile.id),
  ]);

  return (
    <ProfileEditor
      initialData={{
        profile,
        email: user.email ?? null,
      }}
      cityRank={leaderboard.currentUser?.rank ?? null}
      ownedTerritoryCount={ownedTerritoryCount}
    />
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileContent />
    </Suspense>
  );
}
