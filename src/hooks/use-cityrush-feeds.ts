"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { CITYRUSH_QUERY_KEYS } from "@/hooks/use-cityrush-realtime";

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error ?? "Veri yüklenemedi.");
  }
  return data as T;
}

export function useLeaderboard(
  period: "all" | "week" = "all",
  initialData?: unknown,
) {
  return useQuery({
    queryKey: [...CITYRUSH_QUERY_KEYS.leaderboard, period],
    queryFn: () =>
      getJson<{
        period: "all" | "week";
        entries: Array<{
          id: string;
          username: string;
          displayName: string;
          avatarColor: string | null;
          level: number;
          xp: number;
          influence: number;
          ownedTerritories: number;
          rank: number;
          isCurrentUser: boolean;
        }>;
        currentUser: {
          id: string;
          username: string;
          displayName: string;
          level: number;
          xp: number;
          influence: number;
          ownedTerritories: number;
          rank: number;
          playerAhead: {
            id: string;
            username: string;
            displayName: string;
            xp: number;
            rank: number;
          } | null;
          xpToAhead: number | null;
        } | null;
      }>(`/api/leaderboard?period=${period}`),
    initialData: initialData as never,
  });
}

export function useActivity() {
  return useInfiniteQuery({
    queryKey: CITYRUSH_QUERY_KEYS.activity,
    queryFn: ({ pageParam }) =>
      getJson<{
        items: Array<{
          id: string;
          type: string;
          metadata: Record<string, unknown>;
          createdAt: string;
          actorName: string;
          username: string;
          territoryName: string | null;
          missionTitle: string | null;
        }>;
        nextCursor: string | null;
      }>(
        `/api/activity${pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : ""}`,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  });
}

export function useNotifications() {
  return useQuery({
    queryKey: CITYRUSH_QUERY_KEYS.notifications,
    queryFn: () =>
      getJson<{
        notifications: Array<{
          id: string;
          title: string;
          message: string;
          isRead: boolean;
          createdAt: string;
        }>;
      }>("/api/notifications"),
    refetchInterval: 60000,
  });
}

export function useMarkNotificationsRead() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (ids?: string[]) => {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error);
      }
      return result;
    },
    onSuccess: () => {
      void client.invalidateQueries({
        queryKey: CITYRUSH_QUERY_KEYS.notifications,
      });
    },
  });
}
