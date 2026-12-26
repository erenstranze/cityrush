import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  completeMissionBodySchema,
  missionIdParamSchema,
} from "@/lib/validations/mission";
import { GameServiceError } from "@/server/services/errors";
import { completeMission } from "@/server/services/mission.service";

export async function POST(
  request: Request,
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

    const rawBody = await request.json().catch(() => null);
    const parsedBody = completeMissionBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_REQUEST",
            message: "Geçersiz görev tamamlama isteği.",
          },
        },
        { status: 400 },
      );
    }

    const body = parsedBody.data;
    const isCheckInPayload = "latitude" in body;

    const result = await completeMission({
      authUserId: user.id,
      missionId: parsedParams.data.missionId,
      territoryId: isCheckInPayload ? undefined : body.territoryId,
      latitude: isCheckInPayload ? body.latitude : undefined,
      longitude: isCheckInPayload ? body.longitude : undefined,
      accuracy: isCheckInPayload ? body.accuracy : undefined,
    });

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
          message: "Görev tamamlanırken beklenmeyen bir sunucu hatası oluştu.",
        },
      },
      { status: 500 },
    );
  }
}
