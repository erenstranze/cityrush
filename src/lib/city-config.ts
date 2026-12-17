/** Active playable city configuration shared by maps, seed data, and services. */
export const ACTIVE_CITY = {
  key: "eskisehir",
  city: "Eskişehir",
  country: "Türkiye",
  countryCode: "TR",
  cityCode: "ESK",
  center: [30.51833, 39.77139] as [number, number], // [lng, lat], city center
  viewport: {
    center: [30.51833, 39.77139] as [number, number],
    zoom: 12,
    minZoom: 10,
    maxZoom: 16,
  },
  // Broad central-city envelope for seed validation; this is not an administrative boundary.
  seedBounds: {
    south: 39.74,
    north: 39.81,
    west: 30.45,
    east: 30.57,
  },
} as const;
