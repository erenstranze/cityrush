export interface ActivityDisplayItem {
  type: string;
  metadata: Record<string, unknown>;
  actorName: string;
  missionTitle?: string | null;
  territoryName?: string | null;
}

export interface ActivityDisplayOptions {
  territoryName?: string | null;
}

export function getNumericMetadata(
  metadata: Record<string, unknown>,
  key: string,
): number | null {
  const value = metadata[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function resolveTerritoryName(
  item: ActivityDisplayItem,
  options?: ActivityDisplayOptions,
) {
  const metadataName = item.metadata.territoryName;
  if (typeof metadataName === "string" && metadataName.length > 0) {
    return metadataName;
  }
  return item.territoryName ?? options?.territoryName ?? null;
}

/** Natural Turkish action phrase used after "ActorName, ...". */
export function formatActivityAction(
  item: ActivityDisplayItem,
  options?: ActivityDisplayOptions,
): string {
  switch (item.type) {
    case "MISSION_COMPLETED":
      return `“${item.missionTitle ?? "Görev"}” görevini tamamladı.`;
    case "TERRITORY_CAPTURED": {
      const territoryName = resolveTerritoryName(item, options);
      return territoryName
        ? `${territoryName} bölgesinde kontrolü ele geçirdi.`
        : "Bir bölgede kontrolü ele geçirdi.";
    }
    case "LEVEL_UP": {
      const level = getNumericMetadata(item.metadata, "newLevel");
      return level === null
        ? "seviye atladı."
        : `Seviye ${level}'e yükseldi.`;
    }
    case "USER_JOINED":
      return "CityRush'a katıldı.";
    default:
      return "şehirde yeni bir hareket yaptı.";
  }
}

export function formatActivitySecondary(
  item: ActivityDisplayItem,
  options?: ActivityDisplayOptions,
): string | null {
  switch (item.type) {
    case "MISSION_COMPLETED":
      return resolveTerritoryName(item, options);
    case "TERRITORY_CAPTURED": {
      const influence = getNumericMetadata(item.metadata, "actorInfluence");
      return influence === null
        ? "Kontrol el değiştirdi."
        : `${influence.toLocaleString("tr-TR")} INF`;
    }
    default:
      return null;
  }
}

export function formatActivityTime(
  value: string,
  nowMs: number = Date.now(),
): string {
  const date = new Date(value);
  const elapsedSeconds = Math.max(
    0,
    Math.floor((nowMs - date.getTime()) / 1000),
  );

  if (!Number.isFinite(elapsedSeconds)) return "";
  if (elapsedSeconds < 60) return "Şimdi";
  if (elapsedSeconds < 3600) return `${Math.floor(elapsedSeconds / 60)} dk önce`;
  if (elapsedSeconds < 86400) return `${Math.floor(elapsedSeconds / 3600)} sa önce`;
  if (elapsedSeconds < 604800) return `${Math.floor(elapsedSeconds / 86400)} gün önce`;

  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
  }).format(date);
}
