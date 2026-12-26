"use client";

import { Activity, ArrowUpRight, MapPin, Target, UserRoundPlus } from "lucide-react";
import { useActivity } from "@/hooks/use-cityrush-feeds";

interface ActivityItem {
  id: string;
  type: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  actorName: string;
  username: string;
  territoryName: string | null;
  missionTitle: string | null;
}

const EVENT_STYLE: Record<string, {
  icon: typeof Target;
  color: string;
  title: (item: ActivityItem) => string;
  secondary?: (item: ActivityItem) => string | null;
}> = {
  MISSION_COMPLETED: {
    icon: Target,
    color: "text-telemetry-xp bg-telemetry-xp/15",
    title: (item) => `“${item.missionTitle ?? "Görev"}” görevini tamamladı.`,
    secondary: (item) => item.territoryName,
  },
  TERRITORY_CAPTURED: {
    icon: MapPin,
    color: "text-territory-mine bg-territory-mine/15",
    title: (item) => item.territoryName
      ? `${item.territoryName} bölgesinin kontrolünü ele geçirdi.`
      : "Bölgenin kontrolünü ele geçirdi.",
    secondary: (item) => {
      const influence = getNumericMetadata(item.metadata, "actorInfluence");
      return influence === null ? null : `${influence.toLocaleString("tr-TR")} INF`;
    },
  },
  LEVEL_UP: {
    icon: ArrowUpRight,
    color: "text-telemetry-success bg-telemetry-success/15",
    title: () => "seviye atladı.",
    secondary: (item) => {
      const level = getNumericMetadata(item.metadata, "newLevel");
      return level === null ? null : `Seviye ${level}`;
    },
  },
  USER_JOINED: {
    icon: UserRoundPlus,
    color: "text-territory-team bg-territory-team/15",
    title: () => "CityRush'a katıldı.",
  },
};

function getNumericMetadata(metadata: Record<string, unknown>, key: string) {
  const value = metadata[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function formatActivityTime(value: string) {
  const date = new Date(value);
  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (!Number.isFinite(elapsedSeconds)) return "";
  if (elapsedSeconds < 60) return "Şimdi";
  if (elapsedSeconds < 3600) return `${Math.floor(elapsedSeconds / 60)} dk önce`;
  if (elapsedSeconds < 86400) return `${Math.floor(elapsedSeconds / 3600)} sa önce`;
  if (elapsedSeconds < 604800) return `${Math.floor(elapsedSeconds / 86400)} gün önce`;

  return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short" }).format(date);
}

export function ActivityFeed({ compact = false }: { compact?: boolean }) {
  const feed = useActivity();
  if (feed.isLoading) return <p className="px-3 py-5 text-sm text-muted-foreground">Şehir akışı yükleniyor…</p>;
  if (feed.isError) return <p role="alert" className="px-3 py-5 text-sm text-destructive">Şehir akışı yüklenemedi. Sayfayı yenileyip tekrar deneyin.</p>;
  const items = feed.data?.pages.flatMap((page) => page.items) ?? [];
  if (!items.length) return <p className="px-3 py-5 text-sm text-muted-foreground">Şehirde henüz yeni bir hareket yok.</p>;

  return (
    <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
      {items.slice(0, compact ? 5 : undefined).map((item) => {
        const event = EVENT_STYLE[item.type] ?? {
          icon: Activity,
          color: "text-muted-foreground bg-secondary",
          title: () => "şehirde yeni bir hareket var.",
        };
        const Icon = event.icon;
        const secondary = event.secondary?.(item) ?? null;
        const earnedXp = getNumericMetadata(item.metadata, "earnedXp");
        const earnedInfluence = getNumericMetadata(item.metadata, "earnedInfluence");

        return (
          <article key={item.id} className="flex min-w-0 gap-3 px-3.5 py-4 transition-colors hover:bg-secondary/35 sm:gap-4 sm:px-5">
            <span className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-md ${event.color}`}>
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-start justify-between gap-3">
                <p className="min-w-0 text-base leading-snug text-foreground">
                  <strong className="font-bold">{item.actorName},</strong> {event.title(item)}
                </p>
                <time dateTime={item.createdAt} className="shrink-0 whitespace-nowrap pt-0.5 text-xs tabular-nums text-muted-foreground">
                  {formatActivityTime(item.createdAt)}
                </time>
              </div>

              {secondary || (earnedXp !== null || earnedInfluence !== null) ? (
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold">
                  {secondary ? (
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-muted-foreground">
                      {item.type === "MISSION_COMPLETED" ? <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" /> : null}
                      <span className="min-w-0 break-words">{secondary}</span>
                    </span>
                  ) : null}
                  {earnedXp !== null ? <span className="text-telemetry-xp">+{earnedXp} XP</span> : null}
                  {earnedInfluence !== null ? <span className="text-telemetry-influence">+{earnedInfluence} INF</span> : null}
                </div>
              ) : null}
            </div>
          </article>
        );
      })}
      {!compact && feed.hasNextPage ? (
        <button className="w-full min-h-11 p-3 text-sm font-bold text-primary transition-colors hover:bg-primary/5 disabled:opacity-50" disabled={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>
          {feed.isFetchingNextPage ? "Yükleniyor…" : "Daha fazla olay göster"}
        </button>
      ) : null}
    </div>
  );
}
