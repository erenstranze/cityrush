import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { TERRITORY_OWNERSHIP_TOKENS } from "@/lib/design-tokens";
import type {
  H3GeoJsonFeatureCollection,
  TerritoryLabelFeatureCollection,
} from "@/lib/h3";
import { NOISE_LAYER_PATTERNS } from "@/lib/map-style";

export const TERRITORY_SOURCE_ID = "cityrush-territories";
export const TERRITORY_LABEL_SOURCE_ID = "cityrush-territory-labels";

export const TERRITORY_FILL_LAYER_ID = "cityrush-territory-fill";
export const TERRITORY_OUTLINE_LAYER_ID = "cityrush-territory-outline";
export const TERRITORY_SELECTED_OUTLINE_LAYER_ID =
  "cityrush-territory-selected-outline";
export const TERRITORY_LABEL_LAYER_ID = "cityrush-territory-labels";

const OWNERSHIP_COLOR_EXPRESSION: ExpressionSpecification = [
  "match",
  ["get", "ownershipState"],
  "mine",
  TERRITORY_OWNERSHIP_TOKENS.mine.hex,
  "rival",
  TERRITORY_OWNERSHIP_TOKENS.rival.hex,
  "team",
  TERRITORY_OWNERSHIP_TOKENS.team.hex,
  TERRITORY_OWNERSHIP_TOKENS.neutral.hex,
];

const OWNERSHIP_STROKE_EXPRESSION: ExpressionSpecification = [
  "match",
  ["get", "ownershipState"],
  "mine",
  TERRITORY_OWNERSHIP_TOKENS.mine.brightHex,
  "rival",
  TERRITORY_OWNERSHIP_TOKENS.rival.brightHex,
  "team",
  TERRITORY_OWNERSHIP_TOKENS.team.brightHex,
  TERRITORY_OWNERSHIP_TOKENS.neutral.strokeHex,
];

function buildFillOpacityExpression(
  selectedSlug: string | null,
  hoveredSlug: string | null,
): ExpressionSpecification {
  const baseOpacity: ExpressionSpecification = [
    "match",
    ["get", "ownershipState"],
    "neutral",
    0.28,
    0.38,
  ];

  if (selectedSlug && hoveredSlug && selectedSlug !== hoveredSlug) {
    return [
      "case",
      ["==", ["get", "territorySlug"], selectedSlug],
      0.6,
      ["==", ["get", "territorySlug"], hoveredSlug],
      0.5,
      baseOpacity,
    ];
  }

  if (selectedSlug) {
    return [
      "case",
      ["==", ["get", "territorySlug"], selectedSlug],
      0.6,
      baseOpacity,
    ];
  }

  if (hoveredSlug) {
    return [
      "case",
      ["==", ["get", "territorySlug"], hoveredSlug],
      0.5,
      baseOpacity,
    ];
  }

  return baseOpacity;
}

/**
 * Suppresses noisy POI layers and lowers minor road distractions so
 * the H3 territory layer stays the primary visual focal point.
 */
export function muteBasemapNoiseLayers(map: MapLibreMap) {
  const style = map.getStyle();
  if (!style?.layers) return;

  for (const layer of style.layers) {
    const idLower = layer.id.toLowerCase();
    const isNoise = NOISE_LAYER_PATTERNS.some((pattern) =>
      idLower.includes(pattern),
    );
    if (isNoise) {
      map.setLayoutProperty(layer.id, "visibility", "none");
    }
  }
}

export function ensureTerritoryLayers(
  map: MapLibreMap,
  geoJson: H3GeoJsonFeatureCollection,
  labelsGeoJson: TerritoryLabelFeatureCollection,
  selectedSlug: string | null,
  hoveredSlug: string | null,
) {
  if (!map.getSource(TERRITORY_SOURCE_ID)) {
    map.addSource(TERRITORY_SOURCE_ID, {
      type: "geojson",
      data: geoJson as unknown as GeoJSON.FeatureCollection,
      promoteId: "h3Index",
    });
  }

  if (!map.getSource(TERRITORY_LABEL_SOURCE_ID)) {
    map.addSource(TERRITORY_LABEL_SOURCE_ID, {
      type: "geojson",
      data: labelsGeoJson as unknown as GeoJSON.FeatureCollection,
    });
  }

  if (!map.getLayer(TERRITORY_FILL_LAYER_ID)) {
    map.addLayer({
      id: TERRITORY_FILL_LAYER_ID,
      type: "fill",
      source: TERRITORY_SOURCE_ID,
      paint: {
        "fill-color": OWNERSHIP_COLOR_EXPRESSION,
        "fill-opacity": buildFillOpacityExpression(selectedSlug, hoveredSlug),
      },
    });
  }

  if (!map.getLayer(TERRITORY_OUTLINE_LAYER_ID)) {
    map.addLayer({
      id: TERRITORY_OUTLINE_LAYER_ID,
      type: "line",
      source: TERRITORY_SOURCE_ID,
      paint: {
        "line-color": OWNERSHIP_STROKE_EXPRESSION,
        "line-width": 1.8,
        "line-opacity": 0.92,
      },
    });
  }

  // Distinct outline rhythms preserve ownership meaning without relying on color alone.
  for (const [state, dasharray] of [
    ["team", [2, 1]],
    ["rival", [0.5, 1]],
    ["neutral", [3, 1]],
  ] as const) {
    const id = `cityrush-territory-pattern-${state}`;
    if (!map.getLayer(id)) {
      map.addLayer({
        id,
        type: "line",
        source: TERRITORY_SOURCE_ID,
        filter: ["==", ["get", "ownershipState"], state],
        paint: {
          "line-color": OWNERSHIP_STROKE_EXPRESSION,
          "line-width": 2,
          "line-opacity": 0.95,
          "line-dasharray": [...dasharray],
        },
      });
    }
  }

  if (!map.getLayer(TERRITORY_SELECTED_OUTLINE_LAYER_ID)) {
    map.addLayer({
      id: TERRITORY_SELECTED_OUTLINE_LAYER_ID,
      type: "line",
      source: TERRITORY_SOURCE_ID,
      filter: ["==", ["get", "territorySlug"], selectedSlug ?? ""],
      paint: {
        "line-color": "#F1F5F9",
        "line-width": 2.6,
        "line-opacity": 0.95,
      },
    });
  }

  if (!map.getLayer(TERRITORY_LABEL_LAYER_ID) && Boolean(map.getStyle()?.glyphs)) {
    map.addLayer({
      id: TERRITORY_LABEL_LAYER_ID,
      type: "symbol",
      source: TERRITORY_LABEL_SOURCE_ID,
      minzoom: 10.6,
      layout: {
        "text-field": ["get", "territoryName"],
        "text-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          10.6,
          11,
          13.5,
          14,
        ],
        "text-font": ["Noto Sans Bold"],
        "text-transform": "uppercase",
        "text-letter-spacing": 0.08,
        "text-allow-overlap": false,
        "text-ignore-placement": false,
        "text-padding": 8,
      },
      paint: {
        "text-color": "#F1F5F9",
        "text-halo-color": "#0B1420",
        "text-halo-width": 1.8,
      },
    });
  }
}

export function updateTerritorySources(
  map: MapLibreMap,
  geoJson: H3GeoJsonFeatureCollection,
  labelsGeoJson: TerritoryLabelFeatureCollection,
) {
  const territorySource = map.getSource(TERRITORY_SOURCE_ID) as
    | GeoJSONSource
    | undefined;
  if (territorySource) {
    territorySource.setData(geoJson as unknown as GeoJSON.FeatureCollection);
  }

  const labelSource = map.getSource(TERRITORY_LABEL_SOURCE_ID) as
    | GeoJSONSource
    | undefined;
  if (labelSource) {
    labelSource.setData(labelsGeoJson as unknown as GeoJSON.FeatureCollection);
  }
}

export function syncTerritoryHighlightState(
  map: MapLibreMap,
  selectedSlug: string | null,
  hoveredSlug: string | null,
) {
  if (map.getLayer(TERRITORY_FILL_LAYER_ID)) {
    map.setPaintProperty(
      TERRITORY_FILL_LAYER_ID,
      "fill-opacity",
      buildFillOpacityExpression(selectedSlug, hoveredSlug),
    );
  }

  if (map.getLayer(TERRITORY_SELECTED_OUTLINE_LAYER_ID)) {
    map.setFilter(TERRITORY_SELECTED_OUTLINE_LAYER_ID, [
      "==",
      ["get", "territorySlug"],
      selectedSlug ?? "",
    ]);
  }
}
