"use client";

import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Clock,
  Crosshair,
  Loader2,
  MapPin,
  Play,
  Target,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  useCompleteLegacyMission,
  useStartMission,
} from "@/hooks/use-missions";
import {
  CHECK_IN_MAX_ACCURACY_METERS,
  CHECK_IN_RADIUS_METERS,
} from "@/lib/game-rules";
import type {
  CompleteMissionResult,
  MissionDetailForPlayer,
  MissionWithStatus,
} from "@/server/services/mission.service";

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

function getLatestSessionNotice(detail: MissionDetailForPlayer) {
  const latest = detail.latestSession;
  if (!latest) return null;

  if (latest.status === "EXPIRED") {
    return {
      tone: "danger",
      title: "Son oturumun süresi doldu",
      description:
        "30 dakikalık doğrulama süresi tamamlandı. Yeni bir oturum başlatabilirsin.",
    } as const;
  }
  if (latest.status === "CANCELLED") {
    return {
      tone: "danger",
      title: "Son oturum iptal edildi",
      description:
        "Başka bir göreve başladığın için bu görevin önceki oturumu iptal edildi.",
    } as const;
  }
  if (latest.status === "COMPLETED") {
    return {
      tone: "success",
      title: "Son oturum tamamlandı",
      description: "Bu görev için son doğrulama oturumu başarıyla tamamlandı.",
    } as const;
  }
  return null;
}

export function MissionDetailView({
  detail,
}: {
  detail: MissionDetailForPlayer;
}) {
  const router = useRouter();
  const startMission = useStartMission();
  const completeLegacyMission = useCompleteLegacyMission();
  const [actionError, setActionError] = useState<string | null>(null);
  const [completeResult, setCompleteResult] =
    useState<CompleteMissionResult | null>(null);

  const { mission, activeSession } = detail;
  const isCheckIn = mission.category === "CHECK_IN";
  const isActiveForThisMission =
    isCheckIn && activeSession?.missionId === mission.id;
  const hasOtherActiveSession =
    isCheckIn && Boolean(activeSession) && activeSession?.missionId !== mission.id;
  const latestSessionNotice = isActiveForThisMission
    ? null
    : getLatestSessionNotice(detail);

  async function handleStart() {
    setActionError(null);
    try {
      await startMission.mutateAsync(mission.id);
      router.push("/map");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Görev oturumu başlatılamadı.";
      setActionError(message);
      toast.error(message);
    }
  }

  async function handleDirectComplete() {
    // CHECK_IN görevleri yalnızca harita gameplay doğrulamasıyla tamamlanır.
    if (mission.category === "CHECK_IN") return;
    setActionError(null);
    try {
      const result = await completeLegacyMission.mutateAsync({
        missionId: mission.id,
        territoryId: mission.territoryId,
      });
      setCompleteResult(result);
      toast.success(
        `Görev tamamlandı · +${result.rewards.xp} XP · +${result.rewards.influence} INF`,
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Görev tamamlanamadı.";
      setActionError(message);
      toast.error(message);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-4">
      <Link
        href="/missions"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-sm text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Görevler
      </Link>

      <header className="border-l-4 border-telemetry-xp pl-4">
        <p className="game-section-label">
          {mission.territoryName} · {getMissionTypeLabel(mission.category)}
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl">
          {mission.title}
        </h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted-foreground">
          {mission.description}
        </p>
      </header>

      {completeResult ? (
        <section
          role="status"
          aria-live="polite"
          className="rounded-lg border border-telemetry-success/40 border-l-4 border-l-telemetry-success bg-card p-4 sm:p-5"
        >
          <p className="flex items-center gap-2 text-sm font-bold text-telemetry-success">
            <Target className="size-4" aria-hidden="true" />
            Görev tamamlandı
          </p>
          <p className="mt-1 text-lg font-bold text-foreground">
            {completeResult.mission.title}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {completeResult.territory.name} ·{" "}
            {completeResult.territory.playerInfluence.toLocaleString("tr-TR")}{" "}
            INF
          </p>
          <div className="mt-3 flex flex-wrap gap-2 font-mono text-sm font-bold tabular-nums">
            <span className="rounded bg-telemetry-xp/15 px-3 py-1.5 text-telemetry-xp">
              +{completeResult.rewards.xp} XP
            </span>
            <span className="rounded bg-telemetry-influence/15 px-3 py-1.5 text-telemetry-influence">
              +{completeResult.rewards.influence} INF
            </span>
            <span className="rounded bg-secondary px-3 py-1.5 text-foreground">
              Seviye {completeResult.player.level}
              {completeResult.player.leveledUp ? " · Seviye atladın" : ""}
            </span>
          </div>
          {completeResult.territory.ownerChanged ? (
            <p className="mt-2 text-sm font-semibold text-telemetry-success">
              Bölge artık sende: {completeResult.territory.name}
            </p>
          ) : null}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button asChild className="min-h-11 px-4 text-sm font-bold">
              <Link href="/missions">Görevlere Dön</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="min-h-11 px-4 text-sm font-semibold"
            >
              <Link
                href={`/map?territory=${encodeURIComponent(completeResult.territory.slug)}`}
              >
                Haritada Gör
              </Link>
            </Button>
          </div>
        </section>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="game-section-label">XP Ödülü</p>
          <p className="mt-1 font-display text-3xl font-bold leading-none tabular-nums text-telemetry-xp">
            +{mission.xpReward}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="game-section-label">Influence</p>
          <p className="mt-1 font-display text-3xl font-bold leading-none tabular-nums text-telemetry-influence">
            +{mission.influenceReward}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="game-section-label">Bölge</p>
          <p className="mt-1 text-lg font-bold leading-tight text-foreground">
            {mission.territoryName}
          </p>
        </div>
      </div>

      {isCheckIn ? (
        <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
            Check-in kuralları
          </h2>
          <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-muted-foreground">
            <li className="flex gap-2.5">
              <Clock className="mt-0.5 size-4 shrink-0 text-telemetry-xp" aria-hidden="true" />
              <span>Göreve başladığında 30 dakikalık aktif oturum açılır.</span>
            </li>
            <li className="flex gap-2.5">
              <Crosshair className="mt-0.5 size-4 shrink-0 text-telemetry-xp" aria-hidden="true" />
              <span>
                Haritada hedef noktaya {CHECK_IN_RADIUS_METERS} m veya daha yakına
                girdiğinde doğrulama açılır.
              </span>
            </li>
            <li className="flex gap-2.5">
              <MapPin className="mt-0.5 size-4 shrink-0 text-territory-mine" aria-hidden="true" />
              <span>
                GPS doğruluğun en fazla {CHECK_IN_MAX_ACCURACY_METERS} m olmalıdır.
                Konum ve mesafe doğrulaması sunucuda yapılır.
              </span>
            </li>
          </ul>
        </section>
      ) : null}

      <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
        {hasOtherActiveSession && activeSession ? (
          <div className="mb-3 rounded-md border border-telemetry-warning/40 border-l-4 border-l-telemetry-warning bg-secondary px-3.5 py-3">
            <p className="text-sm font-bold text-telemetry-warning">
              Başka bir aktif oturumun var
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {activeSession.missionTitle} görevi devam ediyor. Bu göreve
              başlarsan mevcut oturum iptal edilir.
            </p>
          </div>
        ) : null}

        {isActiveForThisMission && activeSession ? (
          <div className="mb-3 rounded-md border border-telemetry-success/40 border-l-4 border-l-telemetry-success bg-secondary px-3.5 py-3">
            <p className="text-sm font-bold text-telemetry-success">
              Aktif oturum açık
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Bu görevin doğrulama oturumu devam ediyor. Haritada kaldığın
              yerden devam et.
            </p>
          </div>
        ) : null}

        {latestSessionNotice ? (
          <div
            className={`mb-3 rounded-md border border-l-4 px-3.5 py-3 ${
              latestSessionNotice.tone === "danger"
                ? "border-destructive/40 border-l-destructive bg-secondary"
                : "border-telemetry-success/40 border-l-telemetry-success bg-secondary"
            }`}
          >
            <p
              className={`text-sm font-bold ${
                latestSessionNotice.tone === "danger"
                  ? "text-destructive"
                  : "text-telemetry-success"
              }`}
            >
              {latestSessionNotice.title}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {latestSessionNotice.description}
            </p>
          </div>
        ) : null}

        {!mission.canComplete ? (
          <div className="mb-3 flex items-start gap-2 rounded-md border border-border bg-secondary px-3.5 py-3 text-sm text-muted-foreground">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold text-foreground">
                Bu görev şu anda başlatılamaz
              </p>
              <p className="mt-0.5">
                {mission.blockedReason ?? "Görev şu anda uygun değil."}
              </p>
            </div>
          </div>
        ) : null}

        {actionError ? (
          <p
            role="alert"
            className="mb-3 border-l-4 border-destructive bg-destructive/10 px-3 py-2 text-sm font-semibold text-destructive"
          >
            {actionError}
          </p>
        ) : null}

        {isCheckIn ? (
          isActiveForThisMission ? (
            <Button
              asChild
              className="min-h-12 w-full gap-2 px-5 text-base font-bold text-background hover:brightness-95 sm:w-auto sm:min-w-56"
              style={{ backgroundColor: "#F59E0B", color: "#0B1420" }}
            >
              <Link href="/map">
                HARİTADA DEVAM ET
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <Button
              type="button"
              disabled={!mission.canComplete || startMission.isPending}
              onClick={() => void handleStart()}
              className="min-h-12 w-full gap-2 px-5 text-base font-bold text-background hover:brightness-95 sm:w-auto sm:min-w-56"
              style={{ backgroundColor: "#F59E0B", color: "#0B1420" }}
            >
              {startMission.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  OTURUM BAŞLATILIYOR…
                </>
              ) : (
                <>
                  <Play className="size-4" aria-hidden="true" />
                  GÖREVE BAŞLA
                </>
              )}
            </Button>
          )
        ) : (
          <Button
            type="button"
            disabled={!mission.canComplete || completeLegacyMission.isPending}
            onClick={() => void handleDirectComplete()}
            className="min-h-12 w-full gap-2 px-5 text-base font-bold text-background hover:brightness-95 sm:w-auto sm:min-w-56"
            style={{ backgroundColor: "#F59E0B", color: "#0B1420" }}
          >
            {completeLegacyMission.isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                TAMAMLANIYOR…
              </>
            ) : (
              <>
                <Target className="size-4" aria-hidden="true" />
                GÖREVİ TAMAMLA
              </>
            )}
          </Button>
        )}

        {isCheckIn ? (
          <Link
            href="/missions"
            className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            Diğer görevlere dön
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
      </section>
    </div>
  );
}
