"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CITYRUSH_QUERY_KEYS } from "@/hooks/use-cityrush-realtime";
import { PROFILE_QUERY_KEY } from "@/hooks/use-profile";
import type {
  CompleteMissionResult,
  MissionWithStatus,
} from "@/server/services/mission.service";

interface MissionsResponse {
  missions: MissionWithStatus[];
}

async function fetchMissions(): Promise<MissionWithStatus[]> {
  const response = await fetch("/api/missions", {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      payload?.error?.message ?? "Görevler yüklenirken bir hata oluştu.",
    );
  }

  return (payload as MissionsResponse).missions;
}

async function postCompleteMission(input: {
  missionId: string;
  territoryId: string;
}): Promise<CompleteMissionResult> {
  const response = await fetch(`/api/missions/${input.missionId}/complete`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ territoryId: input.territoryId }),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      payload?.error?.message ?? "Görev tamamlanırken bir hata oluştu.",
    );
  }

  return payload as CompleteMissionResult;
}

export function useMissions(initialMissions?: MissionWithStatus[]) {
  return useQuery({
    queryKey: CITYRUSH_QUERY_KEYS.missions,
    queryFn: fetchMissions,
    initialData: initialMissions,
  });
}

export function useCompleteMission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: postCompleteMission,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEY });
      void queryClient.invalidateQueries({
        queryKey: CITYRUSH_QUERY_KEYS.missions,
      });
      void queryClient.invalidateQueries({
        queryKey: CITYRUSH_QUERY_KEYS.territories,
      });
      void queryClient.invalidateQueries({
        queryKey: CITYRUSH_QUERY_KEYS.territoryRoot,
      });
      void queryClient.invalidateQueries({
        queryKey: CITYRUSH_QUERY_KEYS.dashboard,
      });
      void queryClient.invalidateQueries({
        queryKey: CITYRUSH_QUERY_KEYS.leaderboard,
      });
      void queryClient.invalidateQueries({
        queryKey: CITYRUSH_QUERY_KEYS.activity,
      });
      void queryClient.invalidateQueries({
        queryKey: CITYRUSH_QUERY_KEYS.notifications,
      });
    },
  });
}
