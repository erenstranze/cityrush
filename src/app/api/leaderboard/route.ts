import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getLeaderboard } from "@/server/services/leaderboard.service";
import { getProfileByAuthUserId } from "@/server/services/profile.service";

export async function GET(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Oturum açmanız gerekiyor." },
        { status: 401 },
      );
    }

    const profile = await getProfileByAuthUserId(user.id);
    if (!profile) {
      return NextResponse.json(
        { error: "Profil bulunamadı." },
        { status: 404 },
      );
    }

    const period =
      new URL(request.url).searchParams.get("period") === "week"
        ? "week"
        : "all";

    return NextResponse.json(await getLeaderboard(period, profile.id));
  } catch {
    return NextResponse.json(
      { error: "Sıralama yüklenemedi." },
      { status: 500 },
    );
  }
}
