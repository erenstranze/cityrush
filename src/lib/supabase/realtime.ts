"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { hasPublicSupabaseEnv } from "@/lib/env";

export interface CityRushRealtimeHandlers {
  currentUserId?: string | null;
  onTerritoryChange?: () => void;
  onInfluenceChange?: () => void;
  onActivityInsert?: () => void;
  onNotificationInsert?: () => void;
}

/**
 * Subscribes to CityRush PostgreSQL WAL events via Supabase Realtime.
 * Returns an unsubscribe cleanup function.
 */
export function subscribeToCityRushRealtime(
  handlers: CityRushRealtimeHandlers,
): () => void {
  if (!hasPublicSupabaseEnv()) {
    return () => {};
  }

  const supabase = createSupabaseBrowserClient();

  let channel: RealtimeChannel = supabase
    .channel("cityrush-live-world")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "territories" },
      () => handlers.onTerritoryChange?.(),
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "territory_influences" },
      () => handlers.onInfluenceChange?.(),
    )
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "activity_events" },
      () => handlers.onActivityInsert?.(),
    );

  if (handlers.currentUserId) {
    channel = channel.on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${handlers.currentUserId}`,
      },
      () => handlers.onNotificationInsert?.(),
    );
  }

  channel.subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
