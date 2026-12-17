import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      return NextResponse.json(
        { error: "Oturum kapatılırken bir hata oluştu." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      redirectTo: "/login",
    });
  } catch {
    return NextResponse.json(
      { error: "Oturum kapatılırken beklenmeyen bir hata oluştu." },
      { status: 500 },
    );
  }
}
