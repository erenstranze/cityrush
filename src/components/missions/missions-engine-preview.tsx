"use client";

import { ArrowRight, Check, Loader2, MapPin, Target } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCompleteMission, useMissions } from "@/hooks/use-missions";
import { SURFACE_TOKENS, TELEMETRY_TOKENS } from "@/lib/design-tokens";
import type { CompleteMissionResult, MissionWithStatus } from "@/server/services/mission.service";

function getMissionTypeLabel(category: MissionWithStatus["category"]) {
  switch (category) {
    case "CHECK_IN":
      return "Noktayı Doğrula";
    case "EXPLORE":
      return "Rotayı Keşfet";
    case "TACTICAL":
      return "Taktik Görev";
  }
}

export function MissionsEnginePreview({ initialMissions }: { initialMissions: MissionWithStatus[] }) {
  const query = useMissions(initialMissions);
  const missions = query.data ?? initialMissions;
  const activeMissions = missions.filter((mission) => mission.canComplete);
  const completedMissions = missions.filter(
    (mission) => !mission.canComplete && mission.completedCount > 0,
  );
  const completeMission = useCompleteMission();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<CompleteMissionResult | null>(null);

  async function handleComplete(mission: MissionWithStatus) {
    setPendingId(mission.id);
    try {
      const result = await completeMission.mutateAsync({ missionId: mission.id, territoryId: mission.territoryId });
      setLastResult(result);
      toast.success(`+${result.rewards.xp} XP · +${result.rewards.influence} INF (${result.territory.name})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Görev tamamlanamadı.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="space-y-8">
      {lastResult ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-4 border-l-4 border-telemetry-success bg-telemetry-success/5 px-4 py-4 sm:px-5">
          <div>
            <p className="font-semibold text-telemetry-success">Görev tamamlandı</p>
            <p className="mt-1 font-bold text-foreground">{lastResult.mission.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {lastResult.territory.name} · {lastResult.territory.playerInfluence} INF
              {lastResult.territory.ownerChanged ? " · Bölge artık sende" : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-sm font-bold tabular-nums">
            <span className="rounded bg-amber-50 px-3 py-2 text-telemetry-xp">+{lastResult.rewards.xp} XP</span>
            <span className="rounded bg-teal-50 px-3 py-2 text-telemetry-influence">+{lastResult.rewards.influence} INF</span>
            <span className="rounded bg-secondary px-3 py-2 text-foreground">Seviye {lastResult.player.level}{lastResult.player.leveledUp ? " ↑" : ""}</span>
          </div>
        </div>
      ) : null}

      {query.isError ? (
        <p role="alert" className="border-l-4 border-destructive bg-destructive/5 p-3 text-sm text-destructive">
          Görev listesi güncellenemedi. Yeniden deneyin.
        </p>
      ) : null}

      {activeMissions.length === 0 ? (
        <section className="border-l-4 border-telemetry-xp bg-card px-5 py-8 sm:px-7 sm:py-10">
          <Target className="size-7 text-telemetry-xp" aria-hidden="true" />
          <h2 className="mt-4 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Sıradaki görev bekleniyor.
          </h2>
          <p className="mt-2 max-w-xl text-base leading-relaxed text-muted-foreground">
            Tüm mevcut görevleri tamamladın. Yeni görevler açıldığında burada görünecek.
          </p>
          <Button
            asChild
            className="mt-6 min-h-12 w-full px-5 text-base font-bold hover:brightness-95 sm:w-auto"
            style={{ backgroundColor: TELEMETRY_TOKENS.warning, color: SURFACE_TOKENS.textPrimary }}
          >
            <Link href="/map">
              Haritaya Dön <ArrowRight className="ml-2 size-4" aria-hidden="true" />
            </Link>
          </Button>
        </section>
      ) : (
        <section aria-labelledby="active-missions-title">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="active-missions-title" className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Aktif Görevler
            </h2>
            <span className="text-sm font-semibold tabular-nums text-muted-foreground">{activeMissions.length} görev</span>
          </div>

          <div className="grid gap-x-6 lg:grid-cols-2">
            {activeMissions.map((mission) => {
              const busy = pendingId === mission.id;
              return (
                <article key={mission.id} className="border-b border-border py-5 first:border-t">
                  <h3 className="mt-1 font-display text-xl font-bold leading-snug tracking-tight text-foreground sm:text-2xl">
                    {mission.title}
                  </h3>
                  <p className="mt-2 text-base leading-relaxed text-muted-foreground">{mission.description}</p>

                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span className="text-sm font-semibold text-primary">{getMissionTypeLabel(mission.category)}</span>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                      <MapPin className="size-4 text-primary" aria-hidden="true" />{mission.territoryName}
                    </span>
                    <span className="font-display text-lg font-bold tabular-nums text-telemetry-xp">+{mission.xpReward} XP</span>
                    <span className="font-display text-lg font-bold tabular-nums text-telemetry-influence">+{mission.influenceReward} INF</span>
                  </div>

                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleComplete(mission)}
                    className="mt-4 min-h-11 w-full gap-2 px-4 text-sm font-bold hover:brightness-95 sm:w-auto"
                    style={{ backgroundColor: TELEMETRY_TOKENS.warning, color: SURFACE_TOKENS.textPrimary }}
                  >
                    {busy ? <><Loader2 className="size-4 animate-spin" aria-hidden="true" />İşleniyor</> : <>Görevi Tamamla<ArrowRight className="size-4" aria-hidden="true" /></>}
                  </Button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {completedMissions.length > 0 ? (
        <section aria-labelledby="completed-missions-title" className="pt-1">
          <h2 id="completed-missions-title" className="font-display text-lg font-bold text-foreground">
            Tamamlanan Görevler
          </h2>
          <div className="mt-2 divide-y divide-border">
            {completedMissions.map((mission) => (
              <article key={mission.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Check className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <h3 className="min-w-0 text-sm font-semibold text-muted-foreground">{mission.title}</h3>
                  {mission.isRepeatable ? <span className="shrink-0 text-xs text-muted-foreground">Beklemede</span> : null}
                </div>
                <p className="shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">
                  +{mission.xpReward} XP · +{mission.influenceReward} INF
                </p>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
