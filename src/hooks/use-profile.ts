"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UpdateProfileInput } from "@/lib/validations/profile";
import type { AuthenticatedProfile } from "@/server/services/profile.service";

export interface ProfileQueryResponse {
  profile: AuthenticatedProfile;
  email: string | null;
}

export const PROFILE_QUERY_KEY = ["profile", "me"] as const;

async function fetchMyProfile(): Promise<ProfileQueryResponse> {
  const response = await fetch("/api/profile", {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(payload?.error ?? "Profil yüklenemedi.");
  }

  return payload as ProfileQueryResponse;
}

async function patchMyProfile(
  input: UpdateProfileInput,
): Promise<ProfileQueryResponse> {
  const response = await fetch("/api/profile", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(input),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(payload?.error ?? "Profil güncellenemedi.");
  }

  return payload as ProfileQueryResponse;
}

export function useProfile(initialData?: ProfileQueryResponse) {
  return useQuery({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: fetchMyProfile,
    initialData,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: patchMyProfile,
    onSuccess: (data) => {
      queryClient.setQueryData(PROFILE_QUERY_KEY, data);
    },
  });
}
