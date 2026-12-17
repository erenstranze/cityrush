import { NextResponse } from "next/server";
import { getActivityPage } from "@/server/services/activity.service";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    return NextResponse.json(await getActivityPage(url.searchParams.get("cursor"), 20));
  } catch {
    return NextResponse.json({ error: "Aktivite akışı yüklenemedi." }, { status: 400 });
  }
}
