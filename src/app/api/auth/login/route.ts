import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loginSchema } from "@/lib/validations/auth";

export async function POST(request: Request) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Geçerli bir e-posta ve şifre giriniz.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const { email, password } = parsed.data;
    const supabase = await createSupabaseServerClient();

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      const code = error.code ?? "";
      const msg = error.message.toLowerCase();

      if (code === "email_not_confirmed" || msg.includes("email not confirmed")) {
        return NextResponse.json(
          {
            error:
              "Giriş yapmadan önce e-posta adresinize gönderilen doğrulama bağlantısını onaylayın.",
          },
          { status: 403 },
        );
      }

      return NextResponse.json(
        { error: "E-posta veya şifre hatalı." },
        { status: 401 },
      );
    }

    return NextResponse.json({
      ok: true,
      redirectTo: "/dashboard",
    });
  } catch {
    return NextResponse.json(
      { error: "Giriş sırasında beklenmeyen bir sunucu hatası oluştu." },
      { status: 500 },
    );
  }
}
