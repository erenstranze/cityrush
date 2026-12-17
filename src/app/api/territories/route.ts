import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getProfileByAuthUserId } from "@/server/services/profile.service";
import { getTerritoriesListForViewer } from "@/server/services/territory.service";

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json(
        {
          error: {
            code: "UNAUTHENTICATED",
            message: "Bu işlem için oturum açmanız gerekiyor.",
          },
        },
        { status: 401 },
      );
    }

    const profile = await getProfileByAuthUserId(user.id);
    if (!profile) {
      return NextResponse.json(
        {
          error: {
            code: "PROFILE_NOT_FOUND",
            message: "Oyuncu profili bulunamadı.",
          },
        },
        { status: 404 },
      );
    }

    const territories = await getTerritoriesListForViewer(profile.id);

    return NextResponse.json({
      territories,
      viewerProfileId: profile.id,
    });
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "Bölge verileri yüklenemedi.",
        },
      },
      { status: 500 },
    );
  }
}
