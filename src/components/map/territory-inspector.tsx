"use client";

import { AlertCircle, Loader2, RotateCw, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useCompleteLegacyMission } from "@/hooks/use-missions";
import {
  formatActivityAction,
  formatActivitySecondary,
  formatActivityTime,
} from "@/lib/activity-format";
import {
  SURFACE_TOKENS,
  TELEMETRY_TOKENS,
  TERRITORY_OWNERSHIP_TOKENS,
} from "@/lib/design-tokens";
import type { CompleteMissionResult } from "@/server/services/mission.service";
import type {
  TerritoryDetail,
  TerritoryMissionItem,
} from "@/server/services/territory.service";

interface TerritoryInspectorProps {
  selectedSlug: string | null;
  territory: TerritoryDetail | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onClose: () => void;
}

const MOBILE_SHEET_MEDIA_QUERY = "(max-width: 63.999rem)";

function useMobileSheetEnabled() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(MOBILE_SHEET_MEDIA_QUERY);
    const sync = () => setEnabled(mediaQuery.matches);

    sync();
    mediaQuery.addEventListener("change", sync);
    return () => mediaQuery.removeEventListener("change", sync);
  }, []);

  return enabled;
}

function getTerritoryStatus(territory: TerritoryDetail) {
  const isMine = territory.viewerStatus.isOwner || territory.ownershipState === "mine";
  const isTeam = !isMine && territory.ownershipState === "team";
  const isRival = !isMine && !isTeam && Boolean(territory.owner);
  const status = isMine
    ? "Senin bölgen"
    : isTeam
      ? "Takım bölgesi"
      : isRival
        ? "Rakip bölgesi"
        : "Sahipsiz bölge";
  const color = TERRITORY_OWNERSHIP_TOKENS[territory.ownershipState].hex;
  const viewerInfluence = territory.viewerStatus.influenceScore;
  const ownerInfluence = territory.owner?.influence ?? 0;
  const influenceGap = Math.max(0, ownerInfluence - viewerInfluence);
  const requiredInfluence = territory.owner
    ? Math.max(territory.captureThreshold, ownerInfluence + 1)
    : territory.captureThreshold;
  const influenceNeeded = Math.max(0, requiredInfluence - viewerInfluence);
  const progressTarget = isMine || isTeam ? Math.max(viewerInfluence, 1) : requiredInfluence;
  const progress = isMine || isTeam
    ? 100
    : Math.min(100, Math.round((viewerInfluence / Math.max(progressTarget, 1)) * 100));

  let message: string;
  if (isMine) {
    message = "Bölge sende. Kontrolünü korumak için bölgeyi güçlendir.";
  } else if (isTeam) {
    message = "Takımın kontrolünde.";
  } else if (isRival && territory.viewerStatus.isLeading) {
    message = "Öne geçtin. Bir görev tamamla ve bölgeyi ele geçir.";
  } else if (isRival && viewerInfluence > ownerInfluence) {
    message = "Rakibin önündesin. En yüksek Influence değerine ulaş ve bölgeyi ele geçir.";
  } else if (isRival) {
    message = influenceGap > 0
      ? `${influenceGap.toLocaleString("tr-TR")} INF geridesin. Görevlerle farkı kapatıp rakibin önüne geç.`
      : "Rakiple beraberesin. Bir görevle öne geç ve bölgeyi ele geçir.";
  } else if (influenceNeeded > 0) {
    message = `Ele geçirmek için ${influenceNeeded.toLocaleString("tr-TR")} INF daha kazan.`;
  } else {
    message = "Etkin yeterli. Bir görevle kontrolü al.";
  }

  const challenger = territory.influences.find((entry) => !entry.isViewer);
  const advantage = challenger
    ? viewerInfluence - challenger.influenceScore
    : null;

  return {
    isMine,
    isTeam,
    isRival,
    status,
    color,
    message,
    viewerInfluence,
    ownerInfluence,
    influenceGap,
    influenceNeeded,
    progress,
    advantage,
  };
}

function TerritoryInspectorContent({
  selectedSlug,
  territory,
  isLoading,
  isError,
  onRetry,
  onClose,
}: TerritoryInspectorProps) {
  const completeLegacyMission = useCompleteLegacyMission();
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [lastFeedback, setLastFeedback] = useState<{
    missionTitle: string;
    xp: number;
    influence: number;
    ownerChanged: boolean;
    territoryName: string;
  } | null>(null);
  const [missionError, setMissionError] = useState<string | null>(null);

  if (!selectedSlug) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <div className="max-w-xs space-y-2">
          <p className="text-lg font-bold text-foreground">Bölge seç</p>
          <p className="text-sm text-muted-foreground">
            Haritadaki bir bölgeye dokun. Sonraki hamleni birlikte planlayalım.
          </p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div role="status" className="space-y-4 p-5">
        <p className="text-sm text-muted-foreground">Bölge yükleniyor…</p>
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (isError || !territory) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <AlertCircle className="size-6 text-destructive" aria-hidden="true" />
        <p className="text-sm text-foreground">Bölge bilgisi yüklenemedi.</p>
        <Button type="button" size="sm" variant="outline" onClick={onRetry}>
          <RotateCw className="mr-1.5 size-4" aria-hidden="true" />
          Tekrar dene
        </Button>
      </div>
    );
  }

  const status = getTerritoryStatus(territory);

  async function handleComplete(mission: TerritoryMissionItem) {
    // CHECK_IN görevleri bölge panelinden doğrudan tamamlanamaz; gameplay akışı kullanılır.
    if (!territory || mission.category === "CHECK_IN") return;
    setCompletingId(mission.id);
    setMissionError(null);
    setLastFeedback(null);

    try {
      const result: CompleteMissionResult = await completeLegacyMission.mutateAsync({
        missionId: mission.id,
        territoryId: territory.id,
      });
      setLastFeedback({
        missionTitle: result.mission.title,
        xp: result.rewards.xp,
        influence: result.rewards.influence,
        ownerChanged: result.territory.ownerChanged,
        territoryName: result.territory.name,
      });
      toast.success(
        `Görev tamamlandı · +${result.rewards.xp} XP · +${result.rewards.influence} INF`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Görev tamamlanamadı.";
      setMissionError(msg);
      toast.error(msg);
    } finally {
      setCompletingId(null);
    }
  }

  const mainAction = status.isRival
    ? "Bölgeyi Ele Geçir"
    : status.isMine || status.isTeam
      ? "Bölgeyi güçlendir"
      : "İlk görevi başlat";
  const availableMissions = territory.missions.filter((mission) => mission.canComplete);
  const coolingMissions = territory.missions.filter(
    (mission) => !mission.canComplete && mission.isRepeatable && mission.completedCount > 0,
  );
  const hasCompletedMissions = territory.missions.some(
    (mission) => !mission.isRepeatable && mission.completedCount > 0,
  );
  const nextMission = availableMissions[0] ?? null;
  const primaryMissionHref = nextMission
    ? nextMission.category === "CHECK_IN" && nextMission.activeSession
      ? "/map"
      : `/missions/${nextMission.id}`
    : "/missions";
  const influenceDifference = status.viewerInfluence - status.ownerInfluence;

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <header
          className="relative border-b border-border px-5 py-5 pr-14"
          style={{ backgroundColor: TERRITORY_OWNERSHIP_TOKENS[territory.ownershipState].fillRgba }}
        >
          <p
            className="inline-flex rounded-full border px-2.5 py-1 text-sm font-bold"
            style={{
              backgroundColor: SURFACE_TOKENS.elevated,
              color: status.color,
              borderColor: status.color,
            }}
          >
            {status.status}
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-foreground sm:text-4xl">
            {territory.name}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Bölge panelini kapat"
            className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </header>

        <section className="space-y-4 border-b border-border px-5 py-5">
          {status.isRival && territory.owner ? (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-territory-rival">
                    Rakip
                  </p>
                  <p className="mt-1 text-base font-bold leading-tight text-foreground">
                    {territory.owner.displayName}
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold tabular-nums text-territory-rival">
                    {status.ownerInfluence.toLocaleString("tr-TR")} INF
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-territory-mine">
                    Sen
                  </p>
                  <p className="mt-1 text-base font-bold leading-tight text-foreground">
                    {territory.viewerStatus.rank
                      ? `#${territory.viewerStatus.rank} sırada`
                      : "Henüz etkin yok"}
                  </p>
                  <p className="mt-1 font-display text-2xl font-bold tabular-nums text-territory-mine">
                    {status.viewerInfluence.toLocaleString("tr-TR")} INF
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-secondary/60 px-3 py-2 text-sm font-bold">
                <span className="text-muted-foreground">Influence farkı</span>
                <span
                  className={
                    influenceDifference > 0
                      ? "tabular-nums text-telemetry-success"
                      : influenceDifference < 0
                        ? "tabular-nums text-territory-rival"
                        : "tabular-nums text-muted-foreground"
                  }
                >
                  {influenceDifference > 0
                    ? `+${influenceDifference.toLocaleString("tr-TR")} INF öndesin`
                    : influenceDifference < 0
                      ? `${Math.abs(influenceDifference).toLocaleString("tr-TR")} INF geridesin`
                      : "Eşit"}
                </span>
              </div>
            </>
          ) : (
            <div>
              <p className="font-display text-3xl font-bold tabular-nums" style={{ color: status.color }}>
                {(status.isTeam ? status.ownerInfluence : status.viewerInfluence).toLocaleString("tr-TR")} INF
              </p>
              <p className="mt-1 text-base font-semibold text-foreground">
                {status.message}
              </p>
              {status.isMine && status.advantage !== null && status.advantage > 0 ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  Rakiplere karşı {status.advantage.toLocaleString("tr-TR")} INF öndesin.
                </p>
              ) : null}
            </div>
          )}

          {status.isRival || (!status.isMine && !status.isTeam) ? (
            <>
              {status.isRival ? (
                <p className="text-base font-semibold leading-snug text-foreground">
                  {status.message}
                </p>
              ) : null}
              <div
                role="progressbar"
                aria-label={status.isRival ? "Rakip bölgeye karşı ilerlemen" : "Bölgeyi ele geçirme ilerlemen"}
                aria-valuenow={status.progress}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
              >
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{ width: `${status.progress}%`, backgroundColor: status.color }}
                />
              </div>
            </>
          ) : (
            <div
              role="progressbar"
              aria-label="Bölge kontrol durumu"
              aria-valuenow={100}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
            >
              <div className="h-full w-full rounded-full" style={{ backgroundColor: status.color }} />
            </div>
          )}
        </section>

        <section className="px-5 py-5">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h3 className="text-lg font-bold">Bölge görevleri</h3>
            {availableMissions.length > 0 ? (
              <span className="text-sm text-muted-foreground">
                {availableMissions.length} görev
              </span>
            ) : null}
          </div>

          {lastFeedback ? (
            <div role="status" className="mb-3 rounded-md bg-telemetry-success/10 p-3 text-sm">
              <p className="font-semibold text-telemetry-success">
                {lastFeedback.missionTitle} tamamlandı · +{lastFeedback.xp} XP · +{lastFeedback.influence} INF
              </p>
              {lastFeedback.ownerChanged ? (
                <p className="mt-1 text-territory-mine">Bölge artık sende.</p>
              ) : null}
            </div>
          ) : null}

          {missionError ? (
            <div role="alert" className="mb-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {missionError}
            </div>
          ) : null}

          {availableMissions.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">
              {territory.missions.length === 0
                ? "Bu bölgede şu an görev yok."
                : hasCompletedMissions && coolingMissions.length > 0
                  ? "Tamamlanan görevler aşağıda yeniden hazır olduğunda görünür."
                  : hasCompletedMissions
                    ? "Bu bölgedeki tüm görevleri tamamladın."
                    : "Görevler yeniden hazır olduğunda burada görünecek."}
            </p>
          ) : (
            <div className="divide-y divide-border border-y border-border">
              {availableMissions.map((mission) => {
                const isBusy = completingId === mission.id;
                return (
                  <div key={mission.id} className="space-y-2 py-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="min-w-0 text-base font-semibold leading-snug text-foreground">
                        {mission.title}
                      </p>
                      {mission.category === "CHECK_IN" ? (
                        <Button
                          asChild
                          size="sm"
                          className="h-9 shrink-0 px-3 text-xs font-bold text-background hover:brightness-95 sm:text-sm"
                          style={{ backgroundColor: TELEMETRY_TOKENS.warning, color: SURFACE_TOKENS.deep }}
                        >
                          <Link
                            href={
                              mission.activeSession
                                ? "/map"
                                : `/missions/${mission.id}`
                            }
                          >
                            {mission.activeSession
                              ? "HARİTADA DEVAM ET"
                              : "GÖREVE BAŞLA"}
                          </Link>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          disabled={!mission.canComplete || isBusy}
                          onClick={() => handleComplete(mission)}
                          className="h-9 shrink-0 px-3 text-sm"
                        >
                          {isBusy ? (
                            <><Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden="true" />İşleniyor</>
                          ) : (
                            "Tamamla"
                          )}
                        </Button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold tabular-nums">
                      <span className="text-telemetry-influence">+{mission.influenceReward} INF</span>
                      <span className="text-telemetry-xp">+{mission.xpReward} XP</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {coolingMissions.length > 0 ? (
            <div className="mt-4 space-y-2">
              <p className="text-sm font-semibold text-muted-foreground">Yeniden hazır olduğunda</p>
              {coolingMissions.map((mission) => (
                <div key={mission.id} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate text-muted-foreground">{mission.title}</span>
                  <span className="shrink-0 font-semibold tabular-nums text-muted-foreground">
                    +{mission.influenceReward} INF · +{mission.xpReward} XP · Beklemede
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </section>

        <section className="border-t border-border px-5 py-4">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-bold text-foreground">Bölgeden son hareketler</h3>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Canlı akış
            </span>
          </div>
          {territory.recentActivity.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Bu bölgede henüz bir hareket yok.
            </p>
          ) : (
            <ol className="mt-2.5 space-y-2.5">
              {territory.recentActivity.slice(0, 4).map((event) => {
                const action = formatActivityAction(event, {
                  territoryName: territory.name,
                });
                const secondary = formatActivitySecondary(event, {
                  territoryName: territory.name,
                });
                return (
                  <li
                    key={event.id}
                    className="flex items-start justify-between gap-3 text-sm"
                  >
                    <p className="min-w-0 leading-snug text-muted-foreground">
                      <strong className="font-semibold text-foreground">
                        {event.actorName}
                      </strong>
                      , {action}
                      {secondary ? (
                        <span className="font-semibold text-telemetry-influence">
                          {" "}
                          · {secondary}
                        </span>
                      ) : null}
                    </p>
                    <time
                      dateTime={event.createdAt}
                      className="shrink-0 whitespace-nowrap pt-0.5 text-xs tabular-nums text-muted-foreground"
                    >
                      {formatActivityTime(event.createdAt)}
                    </time>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      <div className="shrink-0 border-t border-border bg-card p-4">
        <Link
          href={primaryMissionHref}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-md px-4 py-3 text-base font-bold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
          style={{
            backgroundColor: status.isRival
              ? TERRITORY_OWNERSHIP_TOKENS.rival.hex
              : status.isMine
                ? TERRITORY_OWNERSHIP_TOKENS.mine.hex
                : status.isTeam
                  ? TERRITORY_OWNERSHIP_TOKENS.team.hex
                  : TELEMETRY_TOKENS.warning,
            color: status.isTeam || (!status.isRival && !status.isMine)
              ? SURFACE_TOKENS.deep
              : "#FFFFFF",
          }}
        >
          {mainAction} <span className="ml-2" aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}

export function TerritoryInspector(props: TerritoryInspectorProps) {
  const { selectedSlug, onClose, territory } = props;
  const isMobileSheetEnabled = useMobileSheetEnabled();

  return (
    <>
      <aside
        aria-label="Bölge paneli"
        className="hidden lg:flex lg:w-[320px] lg:shrink-0 lg:flex-col lg:border-l lg:border-border lg:bg-card xl:w-[340px]"
        style={{ borderLeftColor: territory ? TERRITORY_OWNERSHIP_TOKENS[territory.ownershipState].hex : undefined }}
      >
        <TerritoryInspectorContent {...props} />
      </aside>

      {isMobileSheetEnabled ? (
        <Sheet
          open={Boolean(selectedSlug)}
          onOpenChange={(open) => {
            if (!open) onClose();
          }}
        >
          <SheetContent
            side="bottom"
            showCloseButton={false}
            className="h-[76dvh] max-h-[76dvh] overflow-hidden rounded-t-xl border-t border-border bg-card p-0 lg:hidden"
          >
            <SheetHeader className="sr-only">
              <SheetTitle>{territory?.name ?? "Bölge paneli"}</SheetTitle>
              <SheetDescription>Bölge durumu, ilerleme ve görevler.</SheetDescription>
            </SheetHeader>
            <TerritoryInspectorContent {...props} />
          </SheetContent>
        </Sheet>
      ) : null}
    </>
  );
}
