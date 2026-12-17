"use client";

import { useQuery } from "@tanstack/react-query";
import { CITYRUSH_QUERY_KEYS } from "@/hooks/use-cityrush-realtime";
import type {
  TerritoryDetail,
  TerritoryListItem,
} from "@/server/services/territory.service";

export interface TerritoriesResponse {
  territories: TerritoryListItem[];
  viewerProfileId: string;
}

export interface TerritoryDetailResponse {
  territory: TerritoryDetail;
}

async function fetchTerritories(): Promise<TerritoriesResponse> {
  const response = await fetch("/api/territories", {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      payload?.error?.message ?? "Territory data could not be loaded.",
    );
  }

  return payload as TerritoriesResponse;
}

async function fetchTerritoryBySlug(slug: string): Promise<TerritoryDetail> {
  const response = await fetch(`/api/territories/${encodeURIComponent(slug)}`, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      payload?.error?.message ?? "Territory details could not be loaded.",
    );
  }

  return (payload as TerritoryDetailResponse).territory;
}

export function useTerritories(initialData?: TerritoriesResponse) {
  return useQuery({
    queryKey: CITYRUSH_QUERY_KEYS.territories,
    queryFn: fetchTerritories,
    initialData,
  });
}

export function useTerritory(slug: string | null) {
  return useQuery({
    queryKey: CITYRUSH_QUERY_KEYS.territory(slug ?? ""),
    queryFn: () => fetchTerritoryBySlug(slug!),
    enabled: Boolean(slug),
  });
}
