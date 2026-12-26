import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getNotificationsForUser,
  markNotificationsRead,
} from "@/server/services/notification.service";
import { getProfileByAuthUserId } from "@/server/services/profile.service";

async function getUserProfile() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  return getProfileByAuthUserId(user.id);
}

export async function GET() {
  try {
    const profile = await getUserProfile();
    if (!profile) {
      return NextResponse.json(
        { error: "Oturum açmanız gerekiyor." },
        { status: 401 },
      );
    }

    return NextResponse.json({
      notifications: await getNotificationsForUser(profile.id),
    });
  } catch {
    return NextResponse.json(
      { error: "Bildirimler yüklenemedi." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const profile = await getUserProfile();
    if (!profile) {
      return NextResponse.json(
        { error: "Oturum açmanız gerekiyor." },
        { status: 401 },
      );
    }

    const schema = z.object({
      ids: z.array(z.string().uuid()).max(100).optional(),
    });
    const body = schema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return NextResponse.json(
        { error: "Bildirim isteği geçersiz." },
        { status: 400 },
      );
    }

    const updated = await markNotificationsRead(profile.id, body.data.ids);
    return NextResponse.json({ updated: updated.length });
  } catch {
    return NextResponse.json(
      { error: "Bildirimler güncellenemedi." },
      { status: 500 },
    );
  }
}
