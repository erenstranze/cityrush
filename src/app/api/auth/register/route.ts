import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { registerSchema } from "@/lib/validations/auth";
import {
  getProfileByAuthUserId,
  isUsernameTaken,
} from "@/server/services/profile.service";

export async function POST(request: Request) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Lütfen form alanlarını kontrol ediniz.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const { email, username, displayName, password } = parsed.data;

    const taken = await isUsernameTaken(username);
    if (taken) {
      return NextResponse.json(
        {
          error: "Bu kullanıcı adı zaten alınmış.",
          fieldErrors: {
            username: ["Bu kullanıcı adı başka bir oyuncu tarafından kullanılıyor."],
          },
        },
        { status: 409 },
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username,
          display_name: displayName,
        },
      },
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("already registered") || msg.includes("already exists")) {
        return NextResponse.json(
          {
            error: "Bu e-posta adresi ile zaten kayıtlı bir hesap var.",
            fieldErrors: {
              email: ["Bu e-posta adresi zaten kullanımda."],
            },
          },
          { status: 409 },
        );
      }

      if (msg.includes("rate limit") || error.status === 429) {
        return NextResponse.json(
          {
            error:
              "Çok fazla kayıt denemesi yapıldı. Lütfen biraz bekleyip tekrar deneyin.",
          },
          { status: 429 },
        );
      }

      return NextResponse.json(
        { error: "Kayıt işlemi tamamlanamadı. Lütfen bilgilerinizi kontrol edin." },
        { status: 400 },
      );
    }

    // Supabase returns an empty identities array when email already exists and enumeration protection is enabled.
    if (
      data.user &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      return NextResponse.json(
        {
          error: "Bu e-posta adresi ile zaten kayıtlı bir hesap var.",
          fieldErrors: {
            email: ["Bu e-posta adresi zaten kullanımda."],
          },
        },
        { status: 409 },
      );
    }

    const profile = data.user
      ? await getProfileByAuthUserId(data.user.id)
      : null;

    return NextResponse.json(
      {
        ok: true,
        needsEmailConfirmation: !data.session,
        profileSynced: Boolean(profile),
        redirectTo: data.session ? "/dashboard" : "/login",
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: "Kayıt sırasında beklenmeyen bir sunucu hatası oluştu." },
      { status: 500 },
    );
  }
}
