import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { territorySlugParamSchema } from "@/lib/validations/territory";
import { getProfileByAuthUserId } from "@/server/services/profile.service";
import { getTerritoryDetailBySlug } from "@/server/services/territory.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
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

    const rawParams = await context.params;
    const parsed = territorySlugParamSchema.safeParse(rawParams);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_REQUEST",
            message: "Geçersiz bölge kimliği.",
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

    const territory = await getTerritoryDetailBySlug(
      parsed.data.slug,
      profile.id,
    );
    if (!territory) {
      return NextResponse.json(
        {
          error: {
            code: "TERRITORY_NOT_FOUND",
            message: "Seçilen bölge bulunamadı.",
          },
        },
        { status: 404 },
      );
    }

    return NextResponse.json({ territory });
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "Bölge detayı yüklenemedi.",
        },
      },
      { status: 500 },
    );
  }
}
