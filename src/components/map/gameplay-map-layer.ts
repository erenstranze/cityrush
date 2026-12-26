import {
  Marker,
  type GeoJSONSource,
  type Map as MapLibreMap,
} from "maplibre-gl";
import { TELEMETRY_TOKENS } from "@/lib/design-tokens";

export const GAMEPLAY_ROUTE_SOURCE_ID = "cityrush-gameplay-route";
export const GAMEPLAY_ROUTE_LAYER_ID = "cityrush-gameplay-route-line";

export interface GameplayPoint {
  latitude: number;
  longitude: number;
}

const EMPTY_FEATURE_COLLECTION = {
  type: "FeatureCollection" as const,
  features: [],
};

export function ensureGameplayLayers(map: MapLibreMap) {
  if (!map.getSource(GAMEPLAY_ROUTE_SOURCE_ID)) {
    map.addSource(GAMEPLAY_ROUTE_SOURCE_ID, {
      type: "geojson",
      data: EMPTY_FEATURE_COLLECTION,
    });
  }

  if (!map.getLayer(GAMEPLAY_ROUTE_LAYER_ID)) {
    map.addLayer({
      id: GAMEPLAY_ROUTE_LAYER_ID,
      type: "line",
      source: GAMEPLAY_ROUTE_SOURCE_ID,
      layout: {
        "line-cap": "round",
        "line-join": "round",
      },
      paint: {
        "line-color": TELEMETRY_TOKENS.xp,
        "line-width": 3,
        "line-opacity": 0.95,
        "line-dasharray": [1.4, 1],
      },
    });
  }
}

export function syncGameplayRoute(
  map: MapLibreMap,
  player: GameplayPoint | null,
  target: GameplayPoint,
) {
  const source = map.getSource(GAMEPLAY_ROUTE_SOURCE_ID) as
    | GeoJSONSource
    | undefined;
  if (!source) return;

  if (!player) {
    source.setData(EMPTY_FEATURE_COLLECTION);
    return;
  }

  source.setData({
    type: "Feature",
    properties: {},
    geometry: {
      type: "LineString",
      coordinates: [
        [player.longitude, player.latitude],
        [target.longitude, target.latitude],
      ],
    },
  });
}

export function clearGameplayRoute(map: MapLibreMap) {
  const source = map.getSource(GAMEPLAY_ROUTE_SOURCE_ID) as
    | GeoJSONSource
    | undefined;
  if (source) {
    source.setData(EMPTY_FEATURE_COLLECTION);
  }
}

export function createPlayerMarker(): Marker {
  const element = document.createElement("div");
  element.className = "cityrush-map-player-marker";
  element.setAttribute("aria-label", "Oyuncu konumu");
  element.setAttribute("role", "img");
  return new Marker({ element, anchor: "center" });
}

export function createTargetMarker(): Marker {
  const element = document.createElement("div");
  element.className = "cityrush-map-target-marker";
  element.setAttribute("aria-label", "Görev hedefi");
  element.setAttribute("role", "img");
  return new Marker({ element, anchor: "center" });
}
