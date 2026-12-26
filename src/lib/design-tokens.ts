/**
 * CityRush Design Token System
 * Single source of truth shared between Tailwind/CSS variables and MapLibre GL JS layers.
 * "Renk veridir, süs değil." — Colors encode territory & game state.
 */

export const TERRITORY_OWNERSHIP_TOKENS = {
  mine: {
    label: "Mine",
    trLabel: "Benim Bölgem",
    hex: "#3B82F6",
    brightHex: "#60A5FA",
    fillRgba: "rgba(59, 130, 246, 0.22)",
    fillHoverRgba: "rgba(59, 130, 246, 0.32)",
    fillSelectedRgba: "rgba(59, 130, 246, 0.42)",
    strokeHex: "#3B82F6",
    cssVar: "var(--territory-mine)",
  },
  rival: {
    label: "Rival",
    trLabel: "Rakip Kontrolü",
    hex: "#A855F7",
    brightHex: "#C084FC",
    fillRgba: "rgba(168, 85, 247, 0.20)",
    fillHoverRgba: "rgba(168, 85, 247, 0.30)",
    fillSelectedRgba: "rgba(168, 85, 247, 0.40)",
    strokeHex: "#A855F7",
    cssVar: "var(--territory-rival)",
  },
  team: {
    label: "Team",
    trLabel: "Takım / İttifak",
    hex: "#14B8A6",
    brightHex: "#2DD4BF",
    fillRgba: "rgba(20, 184, 166, 0.20)",
    fillHoverRgba: "rgba(20, 184, 166, 0.30)",
    fillSelectedRgba: "rgba(20, 184, 166, 0.40)",
    strokeHex: "#14B8A6",
    cssVar: "var(--territory-team)",
  },
  neutral: {
    label: "Unclaimed",
    trLabel: "Sahipsiz Bölge",
    hex: "#94A3B8",
    brightHex: "#CBD5E1",
    fillRgba: "rgba(148, 163, 184, 0.18)",
    fillHoverRgba: "rgba(148, 163, 184, 0.28)",
    fillSelectedRgba: "rgba(148, 163, 184, 0.36)",
    strokeHex: "#64748B",
    cssVar: "var(--territory-neutral)",
  },
} as const;

export type TerritoryOwnershipState = keyof typeof TERRITORY_OWNERSHIP_TOKENS;

export const SURFACE_TOKENS = {
  deep: "#0B1420",
  ground: "#142131",
  elevated: "#19283A",
  border: "#26384B",
  textPrimary: "#F1F5F9",
  textSecondary: "#94A3B8",
  textMuted: "#64748B",
} as const;

export const TELEMETRY_TOKENS = {
  xp: "#F59E0B",
  influence: "#14B8A6",
  success: "#22C55E",
  warning: "#F59E0B",
  danger: "#EF4444",
} as const;

