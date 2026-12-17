import type { TerritoryOwnershipState } from "@/lib/design-tokens";

export type TerritoryDifficulty = "EASY" | "MEDIUM" | "HARD";
export type MissionCategory = "EXPLORE" | "CHECK_IN" | "TACTICAL";
export type ActivityType =
  | "MISSION_COMPLETED"
  | "TERRITORY_CAPTURED"
  | "LEVEL_UP"
  | "USER_JOINED";
export type NotificationType =
  | "TERRITORY_LOST"
  | "TERRITORY_CAPTURED"
  | "LEVEL_UP"
  | "SYSTEM";

export interface PlayerSummary {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
  xp: number;
  level: number;
  isDemo: boolean;
}

export interface TerritorySummary {
  id: string;
  slug: string;
  name: string;
  district: string;
  description: string;
  h3Resolution: number;
  h3Indexes: string[];
  centerLat: number;
  centerLng: number;
  difficulty: TerritoryDifficulty;
  captureThreshold: number;
  ownerId: string | null;
  ownerUsername: string | null;
  ownerDisplayName: string | null;
  ownerInfluence: number;
  ownershipState: TerritoryOwnershipState;
  capturedAt: string | null;
}

export interface MissionSummary {
  id: string;
  slug: string;
  territoryId: string;
  territorySlug: string;
  territoryName: string;
  title: string;
  description: string;
  category: MissionCategory;
  xpReward: number;
  influenceReward: number;
  isRepeatable: boolean;
  cooldownMinutes: number | null;
}
