import { NextResponse } from "next/server";
import { hasPublicSupabaseEnv } from "@/lib/env";
import { ACTIVE_CITY } from "@/lib/city-config";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: "CityRush",
    city: ACTIVE_CITY.city,
    phase: 1,
    supabaseConfigured: hasPublicSupabaseEnv(),
    databaseConfigured: Boolean(process.env.DATABASE_URL),
    timestamp: new Date().toISOString(),
  });
}
