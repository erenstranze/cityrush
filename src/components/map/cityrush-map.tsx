"use client";

import {
  AttributionControl,
  Map as MapLibreMap,
  setWorkerUrl,
  type MapLayerMouseEvent,
  type StyleSpecification,
} from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  clearGameplayRoute,
  createPlayerMarker,
  createTargetMarker,
  ensureGameplayLayers,
  syncGameplayRoute,
  type GameplayPoint,
} from "@/components/map/gameplay-map-layer";
import { MapControls } from "@/components/map/map-controls";
import { MapLegend } from "@/components/map/map-legend";
import { toast } from "sonner";
import {
  ensureTerritoryLayers,
  muteBasemapNoiseLayers,
  syncTerritoryHighlightState,
  TERRITORY_FILL_LAYER_ID,
  updateTerritorySources,
} from "@/components/map/territory-layer";
import { TerritoryQuickSelect } from "@/components/map/territory-quick-select";
import { ACTIVE_CITY } from "@/lib/city-config";
import {
  buildTerritoriesGeoJson,
  buildTerritoryLabelsGeoJson,
} from "@/lib/h3";
import { getCityRushMapStyleUrl } from "@/lib/map-style";
import type { TerritoryListItem } from "@/server/services/territory.service";

setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString(),
);

const FALLBACK_DARK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: "cityrush-dark-fallback",
      type: "background",
      paint: {
        "background-color": "#0B1420",
      },
    },
  ],
};

export interface GameplayMapState {
  sessionId: string;
  target: GameplayPoint;
  player: GameplayPoint | null;
}

interface CityRushMapProps {
  territories: TerritoryListItem[];
  viewerProfileId: string;
  selectedSlug: string | null;
  onSelectTerritory: (slug: string) => void;
  gameplay?: GameplayMapState | null;
}

export function CityRushMap({
  territories,
  viewerProfileId,
  selectedSlug,
  onSelectTerritory,
  gameplay = null,
}: CityRushMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [basemapFallback, setBasemapFallback] = useState(false);
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [layerEpoch, setLayerEpoch] = useState(0);
  const [isLocating, setIsLocating] = useState(false);
  const locateMarkerRef = useRef<ReturnType<typeof createPlayerMarker> | null>(
    null,
  );

  const selectedSlugRef = useRef<string | null>(selectedSlug);
  const hoveredSlugRef = useRef<string | null>(hoveredSlug);
  const onSelectRef = useRef(onSelectTerritory);
  const gameplayRef = useRef<GameplayMapState | null>(gameplay);
  const playerMarkerRef = useRef<ReturnType<typeof createPlayerMarker> | null>(
    null,
  );
  const targetMarkerRef = useRef<ReturnType<typeof createTargetMarker> | null>(
    null,
  );
  const focusedSessionRef = useRef<string | null>(null);
  const fittedSessionRef = useRef<string | null>(null);

  useEffect(() => {
    gameplayRef.current = gameplay;
  }, [gameplay]);

  useEffect(() => {
    selectedSlugRef.current = selectedSlug;
  }, [selectedSlug]);

  useEffect(() => {
    hoveredSlugRef.current = hoveredSlug;
  }, [hoveredSlug]);

  useEffect(() => {
    onSelectRef.current = onSelectTerritory;
  }, [onSelectTerritory]);

  const geoJson = useMemo(
    () => buildTerritoriesGeoJson(territories, viewerProfileId),
    [territories, viewerProfileId],
  );

  const labelsGeoJson = useMemo(
    () => buildTerritoryLabelsGeoJson(territories, viewerProfileId),
    [territories, viewerProfileId],
  );

  const geoJsonRef = useRef(geoJson);
  const labelsGeoJsonRef = useRef(labelsGeoJson);

  useEffect(() => {
    geoJsonRef.current = geoJson;
    labelsGeoJsonRef.current = labelsGeoJson;
  }, [geoJson, labelsGeoJson]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let styleInitialized = false;
    let fallbackApplied = false;

    const map = new MapLibreMap({
      container,
      style: getCityRushMapStyleUrl(),
      center: ACTIVE_CITY.viewport.center,
      zoom: ACTIVE_CITY.viewport.zoom,
      minZoom: ACTIVE_CITY.viewport.minZoom,
      maxZoom: ACTIVE_CITY.viewport.maxZoom,
      attributionControl: false,
    });

    map.addControl(new AttributionControl({ compact: true }), "bottom-left");
    mapRef.current = map;

    const attachGameLayers = () => {
      styleInitialized = true;
      if (!fallbackApplied) {
        muteBasemapNoiseLayers(map);
      }
      ensureTerritoryLayers(
        map,
        geoJsonRef.current,
        labelsGeoJsonRef.current,
        selectedSlugRef.current,
        hoveredSlugRef.current,
      );
      if (gameplayRef.current) {
        ensureGameplayLayers(map);
      }
      setMapReady(true);
      setLayerEpoch((epoch) => epoch + 1);
    };

    map.on("load", attachGameLayers);

    map.on("error", () => {
      if (!styleInitialized && !fallbackApplied) {
        fallbackApplied = true;
        setBasemapFallback(true);
        map.setStyle(FALLBACK_DARK_STYLE);
        map.once("styledata", attachGameLayers);
      }
    });

    map.on("mousemove", TERRITORY_FILL_LAYER_ID, (event: MapLayerMouseEvent) => {
      if (gameplayRef.current) return;
      map.getCanvas().style.cursor = "pointer";
      const slug = event.features?.[0]?.properties?.territorySlug as
        | string
        | undefined;
      if (slug && slug !== hoveredSlugRef.current) {
        setHoveredSlug(slug);
      }
    });

    map.on("mouseleave", TERRITORY_FILL_LAYER_ID, () => {
      map.getCanvas().style.cursor = "";
      if (hoveredSlugRef.current !== null) {
        setHoveredSlug(null);
      }
    });

    map.on("click", TERRITORY_FILL_LAYER_ID, (event: MapLayerMouseEvent) => {
      if (gameplayRef.current) return;
      const slug = event.features?.[0]?.properties?.territorySlug as
        | string
        | undefined;
      if (slug) {
        onSelectRef.current(slug);
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      playerMarkerRef.current?.remove();
      targetMarkerRef.current?.remove();
      locateMarkerRef.current?.remove();
      playerMarkerRef.current = null;
      targetMarkerRef.current = null;
      locateMarkerRef.current = null;
      focusedSessionRef.current = null;
      fittedSessionRef.current = null;
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Sync GeoJSON data without recreating the MapLibre instance
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    updateTerritorySources(map, geoJson, labelsGeoJson);
  }, [geoJson, labelsGeoJson, mapReady]);

  // Sync selected & hovered visual highlights cleanly via MapLibre expressions
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    syncTerritoryHighlightState(map, selectedSlug, hoveredSlug);
  }, [hoveredSlug, mapReady, selectedSlug]);

  // Smoothly focus camera when a territory is selected (disabled during gameplay)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedSlug || gameplay) return;

    const target = territories.find((t) => t.slug === selectedSlug);
    if (!target) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    map.flyTo({
      center: [target.centerLng, target.centerLat],
      zoom: Math.max(map.getZoom(), 12.6),
      duration: prefersReducedMotion ? 0 : 500,
    });
  }, [gameplay, mapReady, selectedSlug, territories]);

  // Sync active gameplay markers and straight player -> target route line.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (!gameplay) {
      clearGameplayRoute(map);
      playerMarkerRef.current?.remove();
      targetMarkerRef.current?.remove();
      playerMarkerRef.current = null;
      targetMarkerRef.current = null;
      focusedSessionRef.current = null;
      fittedSessionRef.current = null;
      return;
    }

    ensureGameplayLayers(map);
    const target = gameplay.target;

    if (!targetMarkerRef.current) {
      targetMarkerRef.current = createTargetMarker()
        .setLngLat([target.longitude, target.latitude])
        .addTo(map);
    } else {
      targetMarkerRef.current.setLngLat([target.longitude, target.latitude]);
    }

    if (gameplay.player) {
      if (!playerMarkerRef.current) {
        playerMarkerRef.current = createPlayerMarker()
          .setLngLat([gameplay.player.longitude, gameplay.player.latitude])
          .addTo(map);
      } else {
        playerMarkerRef.current.setLngLat([
          gameplay.player.longitude,
          gameplay.player.latitude,
        ]);
      }
    } else if (playerMarkerRef.current) {
      playerMarkerRef.current.remove();
      playerMarkerRef.current = null;
    }

    syncGameplayRoute(map, gameplay.player, target);
  }, [gameplay, layerEpoch, mapReady]);

  // Focus target immediately, then fit both target and latest player fix.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !gameplay) return;

    const prefersReducedMotion =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target: [number, number] = [
      gameplay.target.longitude,
      gameplay.target.latitude,
    ];

    if (focusedSessionRef.current !== gameplay.sessionId) {
      focusedSessionRef.current = gameplay.sessionId;
      fittedSessionRef.current = null;
      map.easeTo({
        center: target,
        zoom: Math.max(map.getZoom(), 14.8),
        duration: prefersReducedMotion ? 0 : 450,
      });
    }

    if (gameplay.player && fittedSessionRef.current !== gameplay.sessionId) {
      const player: [number, number] = [
        gameplay.player.longitude,
        gameplay.player.latitude,
      ];
      const bounds: [[number, number], [number, number]] = [
        [
          Math.min(target[0], player[0]),
          Math.min(target[1], player[1]),
        ],
        [
          Math.max(target[0], player[0]),
          Math.max(target[1], player[1]),
        ],
      ];

      const container = map.getContainer();
      const width = container.clientWidth;
      const height = container.clientHeight;
      const isMobile = width < 768;
      const padding = isMobile
        ? {
            top: Math.min(112, Math.max(72, height * 0.15)),
            bottom: Math.min(320, Math.max(190, height * 0.42)),
            left: 28,
            right: 28,
          }
        : {
            top: 96,
            bottom: 96,
            left: 48,
            right: Math.min(430, Math.max(340, width * 0.34)),
          };

      const maxVertical = Math.max(60, height - 120);
      const totalVertical = padding.top + padding.bottom;
      if (totalVertical > maxVertical) {
        const scale = maxVertical / totalVertical;
        padding.top = Math.floor(padding.top * scale);
        padding.bottom = Math.floor(padding.bottom * scale);
      }

      map.fitBounds(bounds, {
        padding,
        maxZoom: 16,
        duration: prefersReducedMotion ? 0 : 650,
      });
      fittedSessionRef.current = gameplay.sessionId;
    }
  }, [gameplay, mapReady, layerEpoch]);

  function handleLocate() {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("Bu tarayıcı konum hizmetini desteklemiyor.");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        const currentMap = mapRef.current;
        if (!currentMap) return;

        const { latitude, longitude } = position.coords;
        if (!locateMarkerRef.current) {
          locateMarkerRef.current = createPlayerMarker()
            .setLngLat([longitude, latitude])
            .addTo(currentMap);
        } else {
          locateMarkerRef.current.setLngLat([longitude, latitude]);
        }

        const prefersReducedMotion = window.matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        currentMap.flyTo({
          center: [longitude, latitude],
          zoom: Math.max(currentMap.getZoom(), 14.5),
          duration: prefersReducedMotion ? 0 : 450,
        });
      },
      (geoError) => {
        setIsLocating(false);
        if (geoError.code === geoError.PERMISSION_DENIED) {
          toast.error("Konum izni gerekli. Tarayıcı ayarlarından izin verin.");
        } else {
          toast.error("Konum alınamadı. GPS sinyalini kontrol edip tekrar deneyin.");
        }
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 12000 },
    );
  }

  // Remove the "locate me" marker when an active gameplay session takes over the map.
  useEffect(() => {
    if (!gameplay) return;
    locateMarkerRef.current?.remove();
    locateMarkerRef.current = null;
  }, [gameplay]);

  function handleZoomIn() {
    mapRef.current?.zoomIn({ duration: 200 });
  }

  function handleZoomOut() {
    mapRef.current?.zoomOut({ duration: 200 });
  }

  function handleReset() {
    const map = mapRef.current;
    if (!map) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    map.flyTo({
      center: ACTIVE_CITY.viewport.center,
      zoom: ACTIVE_CITY.viewport.zoom,
      duration: prefersReducedMotion ? 0 : 450,
    });
  }

  function handleQuickSelect(territory: TerritoryListItem) {
    onSelectTerritory(territory.slug);
  }

  return (
    <div className="relative h-full w-full bg-background overflow-hidden">
      <div
        ref={containerRef}
        aria-label={`${ACTIVE_CITY.city} H3 territory haritası`}
        className="h-full w-full"
      />

      {!mapReady ? (
        <div
          role="status"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-background/85"
        >
          <span className="rounded-md border border-border bg-card px-4 py-2 font-mono text-xs text-muted-foreground">
            Harita hazırlanıyor…
          </span>
        </div>
      ) : null}

      {!gameplay ? (
        <>
          {/* Top-left Territory Quick Select + Status */}
          <div className="absolute left-3 top-3 z-20 flex flex-col gap-2 md:left-4 md:top-4">
            <TerritoryQuickSelect
              territories={territories}
              selectedSlug={selectedSlug}
              onSelect={handleQuickSelect}
            />
            {basemapFallback ? (
              <p className="rounded border border-border bg-card px-2.5 py-1 font-mono text-[10px] text-muted-foreground">
                Harita altlığı yüklenemedi. Bölgeler kullanılabilir.
              </p>
            ) : null}
          </div>

          {/* Bottom-left Legend */}
          <div className="absolute bottom-4 left-3 z-20 md:bottom-5 md:left-4">
            <MapLegend />
          </div>

          {/* Bottom-right Thumb-Friendly Controls */}
          <div className="absolute bottom-4 right-3 z-20 md:bottom-5 md:right-4">
            <MapControls
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onReset={handleReset}
              onLocate={handleLocate}
              isLocating={isLocating}
            />
          </div>
        </>
      ) : basemapFallback ? (
        <p className="absolute bottom-4 left-3 z-20 rounded border border-border bg-card px-2.5 py-1 font-mono text-[10px] text-muted-foreground md:bottom-5 md:left-4">
          Harita altlığı yüklenemedi. Bölgeler kullanılabilir.
        </p>
      ) : null}
    </div>
  );
}
