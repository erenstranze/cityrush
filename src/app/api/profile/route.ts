import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { updateProfileSchema } from "@/lib/validations/profile";
import {
  getProfileByAuthUserId,
  updateProfileByAuthUserId,
} from "@/server/services/profile.service";

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json(
        { error: "Bu işlem için oturum açmanız gerekiyor." },
        { status: 401 },
      );
    }

    const profile = await getProfileByAuthUserId(user.id);
    if (!profile) {
      return NextResponse.json(
        { error: "Oyuncu profili bulunamadı." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      profile,
      email: user.email ?? null,
    });
  } catch {
    return NextResponse.json(
      { error: "Profil bilgileri alınırken bir hata oluştu." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json(
        { error: "Bu işlem için oturum açmanız gerekiyor." },
        { status: 401 },
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = updateProfileSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Profil alanları geçersiz.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const updated = await updateProfileByAuthUserId(user.id, parsed.data);
    if (!updated) {
      return NextResponse.json(
        { error: "Güncellenecek profil bulunamadı." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      profile: updated,
      email: user.email ?? null,
    });
  } catch {
    return NextResponse.json(
      { error: "Profil güncellenirken beklenmeyen bir hata oluştu." },
      { status: 500 },
    );
  }
}
