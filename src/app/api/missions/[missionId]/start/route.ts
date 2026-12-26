import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { missionIdParamSchema } from "@/lib/validations/mission";
import { GameServiceError } from "@/server/services/errors";
import { startMissionSession } from "@/server/services/mission.service";
import { getProfileByAuthUserId } from "@/server/services/profile.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ missionId: string }> },
) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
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

    const rawParams = await context.params;
    const parsedParams = missionIdParamSchema.safeParse(rawParams);
    if (!parsedParams.success) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_REQUEST",
            message: "Geçersiz görev kimliği.",
          },
        },
        { status: 400 },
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

    const result = await startMissionSession(
      profile.id,
      parsedParams.data.missionId,
    );

    return NextResponse.json(result, { status: 200 });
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
          message: "Görev başlatılırken beklenmeyen bir sunucu hatası oluştu.",
        },
      },
      { status: 500 },
    );
  }
}
