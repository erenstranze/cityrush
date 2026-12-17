"use client";

import { AlertCircle, RotateCw } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { CityRushMap } from "@/components/map/cityrush-map";
import { TerritoryInspector } from "@/components/map/territory-inspector";
import { Button } from "@/components/ui/button";
import {
  useTerritories,
  useTerritory,
  type TerritoriesResponse,
} from "@/hooks/use-territories";

export function MapWorkspace({
  initialData,
}: {
  initialData?: TerritoriesResponse;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedSlug = searchParams.get("territory");

  const {
    data: territoriesData,
    isLoading: isTerritoriesLoading,
    isError: isTerritoriesError,
    refetch: refetchTerritories,
  } = useTerritories(initialData);

  const {
    data: selectedTerritory,
    isLoading: isDetailLoading,
    isError: isDetailError,
    refetch: refetchDetail,
  } = useTerritory(selectedSlug);

  const setSelectedSlug = useCallback(
    (slug: string | null) => {
      const nextParams = new URLSearchParams(searchParams.toString());
      if (slug) {
        nextParams.set("territory", slug);
      } else {
        nextParams.delete("territory");
      }
      const queryString = nextParams.toString();
      router.replace(queryString ? `${pathname}?${queryString}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams],
  );

  if (isTerritoriesLoading && !territoriesData) {
    return (
      <div
        role="status"
        className="flex h-full w-full items-center justify-center bg-background"
      >
        <span className="rounded-md border border-border bg-card px-4 py-2 font-mono text-xs text-muted-foreground">
          Bölgeler yükleniyor…
        </span>
      </div>
    );
  }

  if (isTerritoriesError || !territoriesData) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-background p-6 text-center">
        <AlertCircle className="size-6 text-destructive" aria-hidden="true" />
        <p className="text-sm text-foreground">
          Bölgeler yüklenemedi.
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void refetchTerritories()}
        >
          <RotateCw className="mr-1.5 size-4" aria-hidden="true" />
          Tekrar dene
        </Button>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-1 min-h-0 overflow-hidden">
      <div className="relative min-w-0 min-h-0 flex-1">
        <CityRushMap
          territories={territoriesData.territories}
          viewerProfileId={territoriesData.viewerProfileId}
          selectedSlug={selectedSlug}
          onSelectTerritory={(slug) => setSelectedSlug(slug)}
        />
      </div>

      <TerritoryInspector
        selectedSlug={selectedSlug}
        territory={selectedTerritory}
        isLoading={isDetailLoading}
        isError={isDetailError}
        onRetry={() => void refetchDetail()}
        onClose={() => setSelectedSlug(null)}
      />
    </div>
  );
}
