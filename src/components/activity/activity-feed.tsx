"use client";

import { Activity, ArrowUpRight, MapPin, Target, UserRoundPlus } from "lucide-react";
import { useActivity } from "@/hooks/use-cityrush-feeds";
import {
  formatActivityAction,
  formatActivitySecondary,
  formatActivityTime,
  getNumericMetadata,
} from "@/lib/activity-format";

const EVENT_STYLES: Record<
  string,
  { icon: typeof Target; color: string }
> = {
  MISSION_COMPLETED: {
    icon: Target,
    color: "text-telemetry-xp bg-telemetry-xp/15",
  },
  TERRITORY_CAPTURED: {
    icon: MapPin,
    color: "text-territory-rival bg-territory-rival/15",
  },
  LEVEL_UP: {
    icon: ArrowUpRight,
    color: "text-telemetry-success bg-telemetry-success/15",
  },
  USER_JOINED: {
    icon: UserRoundPlus,
    color: "text-territory-team bg-territory-team/15",
  },
};

const FALLBACK_EVENT_STYLE = {
  icon: Activity,
  color: "text-muted-foreground bg-secondary",
};

export function ActivityFeed({ compact = false }: { compact?: boolean }) {
  const feed = useActivity();
  if (feed.isLoading) return <p className="px-3 py-5 text-sm text-muted-foreground">Şehir akışı yükleniyor…</p>;
  if (feed.isError) return <p role="alert" className="px-3 py-5 text-sm text-destructive">Şehir akışı yüklenemedi. Sayfayı yenileyip tekrar deneyin.</p>;
  const items = feed.data?.pages.flatMap((page) => page.items) ?? [];
  if (!items.length) return <p className="px-3 py-5 text-sm text-muted-foreground">Şehirde henüz yeni bir hareket yok.</p>;

  return (
    <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
      {items.slice(0, compact ? 5 : undefined).map((item) => {
        const event = EVENT_STYLES[item.type] ?? FALLBACK_EVENT_STYLE;
        const Icon = event.icon;
        const options = { territoryName: item.territoryName };
        const action = formatActivityAction(item, options);
        const secondary = formatActivitySecondary(item, options);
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
                  <strong className="font-bold">{item.actorName},</strong> {action}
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
                  {earnedXp !== null ? <span className="text-telemetry-xp">+{earnedXp.toLocaleString("tr-TR")} XP</span> : null}
                  {earnedInfluence !== null ? <span className="text-telemetry-influence">+{earnedInfluence.toLocaleString("tr-TR")} INF</span> : null}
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
