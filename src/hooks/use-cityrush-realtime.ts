"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { PROFILE_QUERY_KEY } from "@/hooks/use-profile";
import { subscribeToCityRushRealtime } from "@/lib/supabase/realtime";

export const CITYRUSH_QUERY_KEYS = {
  territories: ["territories"] as const,
  territoryRoot: ["territory"] as const,
  territory: (slug: string) => ["territory", slug] as const,
  leaderboard: ["leaderboard"] as const,
  activity: ["activity"] as const,
  notifications: ["notifications"] as const,
  dashboard: ["dashboard"] as const,
  missions: ["missions"] as const,
};

/**
 * Keeps multi-tab game state synchronized without manual page refreshes.
 * Realtime never owns game logic; it invalidates TanStack Query caches from PostgreSQL WAL events.
 */
export function useCityRushRealtime(currentUserId?: string | null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const unsubscribe = subscribeToCityRushRealtime({
      currentUserId,
      onTerritoryChange: () => {
        void queryClient.invalidateQueries({
          queryKey: CITYRUSH_QUERY_KEYS.territories,
        });
        void queryClient.invalidateQueries({
          queryKey: CITYRUSH_QUERY_KEYS.territoryRoot,
        });
        void queryClient.invalidateQueries({
          queryKey: CITYRUSH_QUERY_KEYS.dashboard,
        });
      },
      onInfluenceChange: () => {
        void queryClient.invalidateQueries({
          queryKey: CITYRUSH_QUERY_KEYS.territories,
        });
        void queryClient.invalidateQueries({
          queryKey: CITYRUSH_QUERY_KEYS.territoryRoot,
        });
        void queryClient.invalidateQueries({
          queryKey: CITYRUSH_QUERY_KEYS.dashboard,
        });
      },
      onActivityInsert: () => {
        void queryClient.invalidateQueries({
          queryKey: CITYRUSH_QUERY_KEYS.activity,
        });
        void queryClient.invalidateQueries({
          queryKey: CITYRUSH_QUERY_KEYS.leaderboard,
        });
        void queryClient.invalidateQueries({
          queryKey: CITYRUSH_QUERY_KEYS.dashboard,
        });
        void queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEY });
      },
      onNotificationInsert: () => {
        void queryClient.invalidateQueries({
          queryKey: CITYRUSH_QUERY_KEYS.notifications,
        });
      },
    });

    return unsubscribe;
  }, [currentUserId, queryClient]);
}
