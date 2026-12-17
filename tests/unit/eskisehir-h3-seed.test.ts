import { cellToLatLng, gridDisk, isValidCell } from "h3-js";
import { describe, expect, it } from "vitest";
import {
  ESKISEHIR_H3_RESOLUTION,
  ESKISEHIR_MISSIONS,
  ESKISEHIR_TERRITORIES,
} from "@/db/seed-data";
import { ACTIVE_CITY } from "@/lib/city-config";
import { buildTerritoriesGeoJson } from "@/lib/h3";

describe("Eskişehir H3 territory seed integrity", () => {
  it("generates resolution-9 territory cells at real Eskişehir area coordinates", () => {
    expect(ESKISEHIR_TERRITORIES).toHaveLength(8);
    const { south, north, west, east } = ACTIVE_CITY.seedBounds;
    const expectedAnchors = new Map([
      ["eskisehir-adalar", [39.777442, 30.515249]],
      ["eskisehir-odunpazari", [39.7630083, 30.5257806]],
      ["eskisehir-sazova", [39.765085, 30.474216]],
      ["eskisehir-anadolu-universitesi", [39.7904, 30.4991]],
      ["eskisehir-kentpark", [39.7936, 30.5397]],
      ["eskisehir-osmangazi-universitesi", [39.7505, 30.48514]],
    ]);

    for (const territory of ESKISEHIR_TERRITORIES) {
      const expectedAnchor = expectedAnchors.get(territory.slug);
      if (expectedAnchor) {
        expect(territory.centerLat).toBeCloseTo(expectedAnchor[0], 5);
        expect(territory.centerLng).toBeCloseTo(expectedAnchor[1], 5);
      }
      expect(territory.h3Resolution).toBe(ESKISEHIR_H3_RESOLUTION);
      expect(territory.h3Indexes.length).toBeGreaterThanOrEqual(3);
      expect(territory.h3Indexes.length).toBeLessThanOrEqual(7);
      expect(territory.centerLat).toBeGreaterThan(south);
      expect(territory.centerLat).toBeLessThan(north);
      expect(territory.centerLng).toBeGreaterThan(west);
      expect(territory.centerLng).toBeLessThan(east);

      for (const h3Index of territory.h3Indexes) {
        expect(isValidCell(h3Index)).toBe(true);
        expect(cellToLatLng(h3Index)[0]).toBeGreaterThan(south);
        expect(cellToLatLng(h3Index)[0]).toBeLessThan(north);
        expect(cellToLatLng(h3Index)[1]).toBeGreaterThan(west);
        expect(cellToLatLng(h3Index)[1]).toBeLessThan(east);
      }

      const [seedLat, seedLng] = cellToLatLng(territory.h3Indexes[0]!);
      expect(Math.hypot(seedLat - territory.centerLat, seedLng - territory.centerLng)).toBeLessThan(0.01);
    }
  });

  it("has zero overlapping H3 cells across all Eskişehir territories", () => {
    const seen = new Set<string>();
    for (const territory of ESKISEHIR_TERRITORIES) {
      for (const cell of territory.h3Indexes) {
        expect(seen.has(cell)).toBe(false);
        seen.add(cell);
      }
    }
  });

  it("keeps each territory as a contiguous H3 cluster", () => {
    for (const territory of ESKISEHIR_TERRITORIES) {
      const cells = new Set(territory.h3Indexes);
      const reached = new Set<string>();
      const queue = [territory.h3Indexes[0]!];

      while (queue.length) {
        const cell = queue.shift()!;
        if (reached.has(cell)) continue;
        reached.add(cell);
        for (const neighbor of gridDisk(cell, 1)) {
          if (cells.has(neighbor) && !reached.has(neighbor)) queue.push(neighbor);
        }
      }

      expect(reached.size).toBe(cells.size);
    }
  });

  it("converts Eskişehir territories into correctly grouped GeoJSON features", () => {
    const geoJson = buildTerritoriesGeoJson(
      ESKISEHIR_TERRITORIES.map((territory, index) => ({
        id: "id-" + index,
        slug: territory.slug,
        name: territory.name,
        h3Indexes: territory.h3Indexes,
        ownerId: index === 0 ? "viewer" : null,
        ownerUsername: index === 0 ? "viewer" : null,
        ownerInfluence: 300,
        captureThreshold: territory.captureThreshold,
      })),
      "viewer",
    );

    expect(geoJson.features).toHaveLength(
      ESKISEHIR_TERRITORIES.reduce((total, territory) => total + territory.h3Indexes.length, 0),
    );
    expect(
      geoJson.features
        .filter((feature) => feature.properties.territorySlug === "eskisehir-adalar")
        .every((feature) => feature.properties.ownershipState === "mine"),
    ).toBe(true);
  });

  it("links every mission to an Eskişehir territory", () => {
    const territorySlugs = new Set(ESKISEHIR_TERRITORIES.map((territory) => territory.slug));
    expect(ESKISEHIR_MISSIONS).toHaveLength(16);
    for (const mission of ESKISEHIR_MISSIONS) {
      expect(territorySlugs.has(mission.territorySlug)).toBe(true);
      expect(mission.xpReward).toBeGreaterThan(0);
      expect(mission.influenceReward).toBeGreaterThan(0);
    }
  });
});
