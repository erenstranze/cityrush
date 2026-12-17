/**
 * CityRush Design Token System
 * Single source of truth shared between Tailwind/CSS variables and MapLibre GL JS layers.
 * "Renk veridir, süs değil." — Colors encode territory & game state.
 */

export const TERRITORY_OWNERSHIP_TOKENS = {
  mine: {
    label: "Mine",
    trLabel: "Benim Bölgem",
    hex: "#2563EB",
    brightHex: "#1D4ED8",
    fillRgba: "rgba(37, 99, 235, 0.22)",
    fillHoverRgba: "rgba(37, 99, 235, 0.32)",
    fillSelectedRgba: "rgba(37, 99, 235, 0.40)",
    strokeHex: "#2563EB",
    cssVar: "var(--territory-mine)",
  },
  rival: {
    label: "Rival",
    trLabel: "Rakip Kontrolü",
    hex: "#7C3AED",
    brightHex: "#6D28D9",
    fillRgba: "rgba(124, 58, 237, 0.20)",
    fillHoverRgba: "rgba(124, 58, 237, 0.30)",
    fillSelectedRgba: "rgba(124, 58, 237, 0.38)",
    strokeHex: "#7C3AED",
    cssVar: "var(--territory-rival)",
  },
  team: {
    label: "Team",
    trLabel: "Takım / İttifak",
    hex: "#0D9488",
    brightHex: "#0F766E",
    fillRgba: "rgba(13, 148, 136, 0.20)",
    fillHoverRgba: "rgba(13, 148, 136, 0.30)",
    fillSelectedRgba: "rgba(13, 148, 136, 0.38)",
    strokeHex: "#0D9488",
    cssVar: "var(--territory-team)",
  },
  neutral: {
    label: "Unclaimed",
    trLabel: "Sahipsiz Bölge",
    hex: "#CBD5E1",
    brightHex: "#64748B",
    fillRgba: "rgba(203, 213, 225, 0.38)",
    fillHoverRgba: "rgba(203, 213, 225, 0.52)",
    fillSelectedRgba: "rgba(203, 213, 225, 0.62)",
    strokeHex: "#64748B",
    cssVar: "var(--territory-neutral)",
  },
} as const;

export type TerritoryOwnershipState = keyof typeof TERRITORY_OWNERSHIP_TOKENS;

export const SURFACE_TOKENS = {
  deep: "#F5F7FA",
  ground: "#FFFFFF",
  elevated: "#F1F5F9",
  border: "#E2E8F0",
  textPrimary: "#17212B",
  textSecondary: "#64748B",
  textMuted: "#94A3B8",
} as const;

export const TELEMETRY_TOKENS = {
  xp: "#D97706",
  influence: "#0D9488",
  success: "#16A34A",
  warning: "#F59E0B",
  danger: "#DC2626",
} as const;

