import { cellToBoundary, cellToLatLng, gridDisk } from "h3-js";
import type { TerritoryOwnershipState } from "@/lib/design-tokens";
import { ACTIVE_CITY } from "@/lib/city-config";

export interface H3GeoJsonFeature {
  type: "Feature";
  id: string;
  properties: {
    territoryId: string;
    territorySlug: string;
    territoryName: string;
    h3Index: string;
    ownershipState: TerritoryOwnershipState;
    ownerUsername: string | null;
    ownerInfluence: number;
    captureThreshold: number;
  };
  geometry: {
    type: "Polygon";
    coordinates: [number, number][][];
  };
}

export interface H3GeoJsonFeatureCollection {
  type: "FeatureCollection";
  features: H3GeoJsonFeature[];
}

export interface TerritoryLabelFeature {
  type: "Feature";
  id: string;
  properties: {
    territoryId: string;
    territorySlug: string;
    territoryName: string;
    ownershipState: TerritoryOwnershipState;
    ownerInfluence: number;
  };
  geometry: {
    type: "Point";
    coordinates: [number, number];
  };
}

export interface TerritoryLabelFeatureCollection {
  type: "FeatureCollection";
  features: TerritoryLabelFeature[];
}

export interface TerritorySpatialInput {
  id: string;
  slug: string;
  name: string;
  h3Indexes: string[];
  ownerId: string | null;
  ownerUsername: string | null;
  ownerInfluence: number;
  captureThreshold: number;
  centerLat?: number;
  centerLng?: number;
}

export function resolveOwnershipStateForViewer(
  ownerId: string | null,
  viewerId?: string | null,
): TerritoryOwnershipState {
  if (!ownerId) return "neutral";
  if (viewerId && ownerId === viewerId) return "mine";
  return "rival";
}

/**
 * Generates a contiguous cluster of H3 hexes around a city coordinate.
 * Useful for deterministic seeding and future dynamic zone expansion.
 */
export function createHexCluster(
  centerH3Index: string,
  radius = 1,
): string[] {
  return gridDisk(centerH3Index, radius);
}

export function getCellCenterLatLng(h3Index: string): {
  lat: number;
  lng: number;
} {
  const [lat, lng] = cellToLatLng(h3Index);
  return { lat, lng };
}

const boundaryCache = new Map<string, [number, number][]>();

export function getMemoizedCellBoundary(h3Index: string): [number, number][] {
  const cached = boundaryCache.get(h3Index);
  if (cached) return cached;

  const boundary = cellToBoundary(h3Index, true) as [number, number][];
  boundaryCache.set(h3Index, boundary);
  return boundary;
}

/**
 * Converts territories and their H3 hex groups into a MapLibre-ready GeoJSON FeatureCollection.
 * Every H3 cell in a territory shares the territory's unified ownership state.
 */
export function buildTerritoriesGeoJson(
  territories: TerritorySpatialInput[],
  viewerId?: string | null,
): H3GeoJsonFeatureCollection {
  const features: H3GeoJsonFeature[] = [];

  for (const territory of territories) {
    const ownershipState = resolveOwnershipStateForViewer(
      territory.ownerId,
      viewerId,
    );

    for (const h3Index of territory.h3Indexes) {
      const boundary = getMemoizedCellBoundary(h3Index);
      features.push({
        type: "Feature",
        id: `${territory.slug}:${h3Index}`,
        properties: {
          territoryId: territory.id,
          territorySlug: territory.slug,
          territoryName: territory.name,
          h3Index,
          ownershipState,
          ownerUsername: territory.ownerUsername,
          ownerInfluence: territory.ownerInfluence,
          captureThreshold: territory.captureThreshold,
        },
        geometry: {
          type: "Polygon",
          coordinates: [boundary],
        },
      });
    }
  }

  return {
    type: "FeatureCollection",
    features,
  };
}

/**
 * Builds Point features for MapLibre symbol labels decoupled from basemap tiles.
 */
export function buildTerritoryLabelsGeoJson(
  territories: TerritorySpatialInput[],
  viewerId?: string | null,
): TerritoryLabelFeatureCollection {
  const features: TerritoryLabelFeature[] = territories.map((territory) => {
    const fallbackCenter =
      territory.h3Indexes[0] !== undefined
        ? getCellCenterLatLng(territory.h3Indexes[0])
        : { lat: ACTIVE_CITY.center[1], lng: ACTIVE_CITY.center[0] };

    const lat = territory.centerLat ?? fallbackCenter.lat;
    const lng = territory.centerLng ?? fallbackCenter.lng;

    return {
      type: "Feature",
      id: `label:${territory.slug}`,
      properties: {
        territoryId: territory.id,
        territorySlug: territory.slug,
        territoryName: territory.name,
        ownershipState: resolveOwnershipStateForViewer(
          territory.ownerId,
          viewerId,
        ),
        ownerInfluence: territory.ownerInfluence,
      },
      geometry: {
        type: "Point",
        coordinates: [lng, lat],
      },
    };
  });

  return {
    type: "FeatureCollection",
    features,
  };
}
