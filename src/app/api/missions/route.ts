import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { GameServiceError } from "@/server/services/errors";
import { getActiveMissionsForPlayer } from "@/server/services/mission.service";
import { getProfileByAuthUserId } from "@/server/services/profile.service";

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

    const activeMissions = await getActiveMissionsForPlayer(profile.id);

    return NextResponse.json({
      missions: activeMissions,
    });
  } catch (err) {
    if (err instanceof GameServiceError) {
      return NextResponse.json(
        {
          error: {
            code: err.code,
            message: err.message,
            ...(err.details ? { details: err.details } : {}),
          },
        },
        { status: err.status },
      );
    }

    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "Görev listesi yüklenirken beklenmeyen bir hata oluştu.",
        },
      },
      { status: 500 },
    );
  }
}
