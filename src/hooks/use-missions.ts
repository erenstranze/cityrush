"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CITYRUSH_QUERY_KEYS } from "@/hooks/use-cityrush-realtime";
import { PROFILE_QUERY_KEY } from "@/hooks/use-profile";
import type {
  CompleteMissionResult,
  MissionWithStatus,
  StartMissionSessionResult,
} from "@/server/services/mission.service";

interface MissionsResponse {
  missions: MissionWithStatus[];
}

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, unknown>;
  };
}

export class MissionApiError extends Error {
  readonly code?: string;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(input: {
    message: string;
    code?: string;
    status: number;
    details?: Record<string, unknown>;
  }) {
    super(input.message);
    this.name = "MissionApiError";
    this.code = input.code;
    this.status = input.status;
    this.details = input.details;
  }
}

function toApiError(
  payload: ApiErrorPayload | null,
  fallbackMessage: string,
  status: number,
): MissionApiError {
  return new MissionApiError({
    message: payload?.error?.message ?? fallbackMessage,
    code: payload?.error?.code,
    status,
    details: payload?.error?.details,
  });
}

async function fetchMissions(): Promise<MissionWithStatus[]> {
  const response = await fetch("/api/missions", {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw toApiError(
      payload,
      "Görevler yüklenirken bir hata oluştu.",
      response.status,
    );
  }

  return (payload as MissionsResponse).missions;
}

export async function postStartMission(
  missionId: string,
): Promise<StartMissionSessionResult> {
  const response = await fetch(`/api/missions/${missionId}/start`, {
    method: "POST",
    headers: { Accept: "application/json" },
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw toApiError(
      payload,
      "Görev oturumu başlatılamadı.",
      response.status,
    );
  }

  return payload as StartMissionSessionResult;
}

async function postMissionCompleteRequest(
  missionId: string,
  body: Record<string, number | string>,
): Promise<CompleteMissionResult> {
  const response = await fetch(`/api/missions/${missionId}/complete`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw toApiError(
      payload,
      "Görev tamamlanırken bir hata oluştu.",
      response.status,
    );
  }

  return payload as CompleteMissionResult;
}

async function postLegacyCompleteMission(input: {
  missionId: string;
  territoryId: string;
}): Promise<CompleteMissionResult> {
  return postMissionCompleteRequest(input.missionId, {
    territoryId: input.territoryId,
  });
}

async function postVerifyCheckInMission(
  input: VerifyCheckInMissionInput,
): Promise<CompleteMissionResult> {
  // CHECK_IN requests carry ONLY the live GPS fix. The server derives the
  // target/territory and validates session, distance and accuracy itself.
  return postMissionCompleteRequest(input.missionId, {
    latitude: input.latitude,
    longitude: input.longitude,
    accuracy: input.accuracy,
  });
}

export function useMissions(initialMissions?: MissionWithStatus[]) {
  return useQuery({
    queryKey: CITYRUSH_QUERY_KEYS.missions,
    queryFn: fetchMissions,
    initialData: initialMissions,
  });
}

export function useStartMission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: postStartMission,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: CITYRUSH_QUERY_KEYS.missions,
      });
      void queryClient.invalidateQueries({
        queryKey: CITYRUSH_QUERY_KEYS.dashboard,
      });
    },
  });
}

function useInvalidateMissionCompletionQueries() {
  const queryClient = useQueryClient();

  return () => {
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
  };
}

/**
 * Legacy direct completion is only valid for non-CHECK_IN missions
 * (EXPLORE / TACTICAL). CHECK_IN missions must use useVerifyCheckInMission
 * from the active map gameplay HUD.
 */
export function useCompleteLegacyMission() {
  const invalidate = useInvalidateMissionCompletionQueries();

  return useMutation({
    mutationFn: postLegacyCompleteMission,
    onSuccess: invalidate,
  });
}

export interface VerifyCheckInMissionInput {
  missionId: string;
  latitude: number;
  longitude: number;
  accuracy: number;
}

/**
 * CHECK_IN verification entry point. Only the gameplay HUD should call this
 * hook; coordinates come from the live device GPS fix and are re-validated
 * authoritatively on the server together with the active mission session.
 */
export function useVerifyCheckInMission() {
  const invalidate = useInvalidateMissionCompletionQueries();

  return useMutation({
    mutationFn: postVerifyCheckInMission,
    onSuccess: invalidate,
  });
}
