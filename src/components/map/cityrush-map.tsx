"use client";

import {
  AttributionControl,
  Map as MapLibreMap,
  setWorkerUrl,
  type MapLayerMouseEvent,
  type StyleSpecification,
} from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import { MapControls } from "@/components/map/map-controls";
import { MapLegend } from "@/components/map/map-legend";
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

const FALLBACK_NIGHT_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: "cityrush-night-fallback",
      type: "background",
      paint: {
        "background-color": "#F5F7FA",
      },
    },
  ],
};

interface CityRushMapProps {
  territories: TerritoryListItem[];
  viewerProfileId: string;
  selectedSlug: string | null;
  onSelectTerritory: (slug: string) => void;
}

export function CityRushMap({
  territories,
  viewerProfileId,
  selectedSlug,
  onSelectTerritory,
}: CityRushMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [basemapFallback, setBasemapFallback] = useState(false);
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);

  const selectedSlugRef = useRef<string | null>(selectedSlug);
  const hoveredSlugRef = useRef<string | null>(hoveredSlug);
  const onSelectRef = useRef(onSelectTerritory);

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
      setMapReady(true);
    };

    map.on("load", attachGameLayers);

    map.on("error", () => {
      if (!styleInitialized && !fallbackApplied) {
        fallbackApplied = true;
        setBasemapFallback(true);
        map.setStyle(FALLBACK_NIGHT_STYLE);
        map.once("styledata", attachGameLayers);
      }
    });

    map.on("mousemove", TERRITORY_FILL_LAYER_ID, (event: MapLayerMouseEvent) => {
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

  // Smoothly focus camera when a territory is selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedSlug) return;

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
  }, [mapReady, selectedSlug, territories]);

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
        />
      </div>
    </div>
  );
}
