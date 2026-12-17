/**
 * Basemap provider configuration isolated from CityRush game logic.
 * Primary: OpenFreeMap Bright (no API key required).
 * Fallback: MapTiler Dataviz light (via NEXT_PUBLIC_MAPTILER_KEY if configured).
 */

export const OPENFREEMAP_DARK_STYLE_URL =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL ||
  "https://tiles.openfreemap.org/styles/bright";

export function getCityRushMapStyleUrl(): string {
  if (process.env.NEXT_PUBLIC_MAP_STYLE_URL) {
    return process.env.NEXT_PUBLIC_MAP_STYLE_URL;
  }

  if (process.env.NEXT_PUBLIC_MAPTILER_KEY) {
    return `https://api.maptiler.com/maps/positron/style.json?key=${process.env.NEXT_PUBLIC_MAPTILER_KEY}`;
  }

  return OPENFREEMAP_DARK_STYLE_URL;
}

/**
 * Layer ID patterns to suppress or mute after the basemap loads
 * so H3 territory layers remain the clear visual focus.
 */
export const NOISE_LAYER_PATTERNS = [
  "poi",
  "housenumber",
  "shop",
  "amenity",
] as const;
