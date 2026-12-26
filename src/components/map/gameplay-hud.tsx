"use client";

import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  RotateCw,
  Target,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { UseGeolocationResult } from "@/hooks/use-geolocation";
import {
  MissionApiError,
  useVerifyCheckInMission,
} from "@/hooks/use-missions";
import {
  CHECK_IN_MAX_ACCURACY_METERS,
  calculateDistanceMeters,
} from "@/lib/game-rules";
import type {
  ActiveGameplaySession,
  CompleteMissionResult,
} from "@/server/services/mission.service";

type LocalSessionState =
  | "ACTIVE"
  | "EXPIRED"
  | "CANCELLED"
  | "COMPLETED"
  | "MISSING";

interface GameplayHudProps {
  gameplay: ActiveGameplaySession;
  geo: UseGeolocationResult;
  completionResult: CompleteMissionResult | null;
  onCompleted: (result: CompleteMissionResult) => void;
  onExitToMap: () => void;
}

const SESSION_BADGE: Record<
  LocalSessionState,
  { label: string; className: string }
> = {
  ACTIVE: {
    label: "AKTİF",
    className: "border-telemetry-success/40 bg-telemetry-success/10 text-telemetry-success",
  },
  EXPIRED: {
    label: "SÜRESİ DOLDU",
    className: "border-destructive/40 bg-destructive/10 text-destructive",
  },
  CANCELLED: {
    label: "İPTAL EDİLDİ",
    className: "border-destructive/40 bg-destructive/10 text-destructive",
  },
  COMPLETED: {
    label: "TAMAMLANDI",
    className: "border-telemetry-success/40 bg-telemetry-success/10 text-telemetry-success",
  },
  MISSING: {
    label: "OTURUM YOK",
    className: "border-border bg-secondary text-muted-foreground",
  },
};

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatDistance(distanceMeters: number | null): string {
  if (distanceMeters === null) return "—";
  if (distanceMeters < 1000) return `${Math.round(distanceMeters)} m`;
  return `${(distanceMeters / 1000).toLocaleString("tr-TR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  })} km`;
}

export function GameplayHud({
  gameplay,
  geo,
  completionResult,
  onCompleted,
  onExitToMap,
}: GameplayHudProps) {
  const verifyCheckIn = useVerifyCheckInMission();
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [serverState, setServerState] = useState<LocalSessionState>("ACTIVE");
  const [submitError, setSubmitError] = useState<string | null>(null);

  const expiresAtMs = new Date(gameplay.session.expiresAt).getTime();
  const startedAtMs = new Date(gameplay.session.startedAt).getTime();
  const fallbackDurationMs = Math.max(0, expiresAtMs - startedAtMs);

  useEffect(() => {
    if (completionResult) return;

    const tick = () => {
      setRemainingMs(Math.max(0, expiresAtMs - Date.now()));
    };
    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [expiresAtMs, completionResult]);

  const isTimeExpired = remainingMs !== null && remainingMs <= 0;
  const effectiveState: LocalSessionState = completionResult
    ? "COMPLETED"
    : isTimeExpired
      ? "EXPIRED"
      : serverState;
  const isActive = effectiveState === "ACTIVE";

  const position = geo.position;
  const distanceMeters = position
    ? calculateDistanceMeters(
        { latitude: position.latitude, longitude: position.longitude },
        {
          latitude: gameplay.target.latitude,
          longitude: gameplay.target.longitude,
        },
      )
    : null;
  const accuracyMeters = position?.accuracyMeters ?? null;
  const accuracyOk =
    accuracyMeters !== null &&
    accuracyMeters <= CHECK_IN_MAX_ACCURACY_METERS;
  const inRange =
    distanceMeters !== null &&
    distanceMeters <= gameplay.target.radiusMeters;
  const readyToVerify =
    isActive &&
    geo.status === "ready" &&
    position !== null &&
    accuracyOk &&
    inRange;
  const canVerify = readyToVerify && !verifyCheckIn.isPending;

  const displayRemainingMs = remainingMs ?? fallbackDurationMs;
  const badge = SESSION_BADGE[effectiveState];

  async function handleVerify() {
    if (!canVerify || !position) return;
    setSubmitError(null);

    try {
      const result = await verifyCheckIn.mutateAsync({
        missionId: gameplay.mission.id,
        latitude: position.latitude,
        longitude: position.longitude,
        accuracy: position.accuracyMeters,
      });
      toast.success(
        `Görev tamamlandı · +${result.rewards.xp} XP · +${result.rewards.influence} INF`,
      );
      onCompleted(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Görev doğrulanamadı.";
      if (err instanceof MissionApiError) {
        if (err.code === "MISSION_SESSION_EXPIRED") {
          setServerState("EXPIRED");
        } else if (err.code === "MISSION_SESSION_CANCELLED") {
          setServerState("CANCELLED");
        } else if (err.code === "MISSION_SESSION_COMPLETED") {
          setServerState("COMPLETED");
        } else if (err.code === "MISSION_SESSION_REQUIRED") {
          setServerState("MISSING");
        }
      }
      setSubmitError(message);
      toast.error(message);
    }
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {/* Active mission banner */}
      <section
        aria-label="Aktif görev"
        className="pointer-events-auto absolute left-3 right-3 top-3 rounded-r-md border border-l-4 border-border border-l-telemetry-xp bg-card/95 px-3 py-2.5 sm:left-4 sm:right-auto sm:top-4 sm:w-[22rem]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-telemetry-xp">
              Aktif görev · Check-in
            </p>
            <h2 className="mt-0.5 truncate font-display text-lg font-bold leading-tight text-foreground sm:text-xl">
              {gameplay.mission.title}
            </h2>
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              {gameplay.territory.name} · {gameplay.territory.district}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <span
              className={`inline-flex rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide ${badge.className}`}
            >
              {badge.label}
            </span>
            <p
              className="mt-1 inline-flex items-center gap-1 font-mono text-base font-bold tabular-nums text-foreground"
              aria-label="Kalan oturum süresi"
            >
              <Clock className="size-3.5 text-muted-foreground" aria-hidden="true" />
              {effectiveState === "ACTIVE"
                ? formatRemaining(displayRemainingMs)
                : effectiveState === "COMPLETED"
                  ? "Bitti"
                  : formatRemaining(0)}
            </p>
          </div>
        </div>
      </section>

      {/* Bottom gameplay panel */}
      <section
        aria-label="Görev doğrulama paneli"
        className="pointer-events-auto absolute inset-x-3 bottom-3 max-h-[72%] overflow-y-auto rounded-lg border border-border bg-card/95 p-3.5 sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-[23rem] sm:p-4"
      >
        {completionResult ? (
          <MissionSuccessContent
            result={completionResult}
            territorySlug={gameplay.territory.slug}
            territoryName={gameplay.territory.name}
            onExitToMap={onExitToMap}
          />
        ) : !isActive ? (
          <SessionStateContent
            state={effectiveState}
            missionId={gameplay.mission.id}
            onExitToMap={onExitToMap}
          />
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Target className="size-4 text-telemetry-xp" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold leading-none text-foreground">
                  Hedefe İlerle
                </h3>
              </div>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {gameplay.target.radiusMeters} m · maks. {gameplay.maxAccuracyMeters} m GPS
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-md border border-border bg-secondary px-3 py-2.5">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Hedefe mesafe
                </p>
                <p
                  className={`mt-1 font-display text-2xl font-bold leading-none tabular-nums ${
                    inRange ? "text-telemetry-success" : "text-telemetry-xp"
                  }`}
                >
                  {formatDistance(distanceMeters)}
                </p>
                <p className="mt-1.5 text-xs font-semibold text-muted-foreground">
                  {distanceMeters === null
                    ? "Konum bekleniyor"
                    : inRange
                      ? "Hedef alanındasın"
                      : `Hedefe ${Math.ceil(distanceMeters - gameplay.target.radiusMeters)} m kaldı`}
                </p>
              </div>

              <div className="rounded-md border border-border bg-secondary px-3 py-2.5">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  GPS doğruluğu
                </p>
                <p
                  className={`mt-1 font-display text-2xl font-bold leading-none tabular-nums ${
                    accuracyMeters === null
                      ? "text-muted-foreground"
                      : accuracyOk
                        ? "text-territory-mine"
                        : "text-destructive"
                  }`}
                >
                  {accuracyMeters === null
                    ? "—"
                    : `±${Math.round(accuracyMeters)} m`}
                </p>
                <p className="mt-1.5 text-xs font-semibold text-muted-foreground">
                  {accuracyMeters === null
                    ? "GPS bekleniyor"
                    : accuracyOk
                      ? "Doğrulama için uygun"
                      : `En fazla ${CHECK_IN_MAX_ACCURACY_METERS} m olmalı`}
                </p>
              </div>
            </div>

            <GeolocationStateBlock geo={geo} accuracyOk={accuracyOk} />

            {geo.status === "ready" && accuracyMeters !== null && !accuracyOk ? (
              <p
                role="alert"
                className="mt-2.5 border-l-4 border-destructive bg-destructive/10 px-3 py-2 text-xs font-semibold leading-relaxed text-destructive"
              >
                GPS doğruluğu yetersiz (maks. {CHECK_IN_MAX_ACCURACY_METERS} m).
                Doğrulama yapılamaz.
              </p>
            ) : null}

            {geo.status === "ready" && accuracyOk && distanceMeters !== null ? (
              <p
                className={`mt-2.5 flex items-center gap-1.5 text-xs font-semibold leading-relaxed ${
                  inRange ? "text-telemetry-success" : "text-muted-foreground"
                }`}
              >
                {inRange ? (
                  <>
                    <Navigation className="size-3.5 shrink-0" aria-hidden="true" />
                    Hedef alanındasın. Doğrulamaya hazırsın.
                  </>
                ) : (
                  `Doğrulamak için hedefin ${gameplay.target.radiusMeters} m yakınına gir.`
                )}
              </p>
            ) : null}

            {submitError ? (
              <p
                role="alert"
                className="mt-2.5 border-l-4 border-destructive bg-destructive/10 px-3 py-2 text-xs font-semibold leading-relaxed text-destructive"
              >
                {submitError}
              </p>
            ) : null}

            <Button
              type="button"
              onClick={() => void handleVerify()}
              disabled={!canVerify}
              className="mt-3 min-h-12 w-full gap-2 px-4 text-sm font-bold tracking-wide text-background hover:brightness-95"
              style={{ backgroundColor: "#F59E0B", color: "#0B1420" }}
            >
              {verifyCheckIn.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  DOĞRULANIYOR…
                </>
              ) : (
                <>
                  <Target className="size-4" aria-hidden="true" />
                  GÖREVİ DOĞRULA
                </>
              )}
            </Button>
          </>
        )}
      </section>
    </div>
  );
}

function GeolocationStateBlock({
  geo,
  accuracyOk,
}: {
  geo: UseGeolocationResult;
  accuracyOk: boolean;
}) {
  if (geo.status === "ready" && accuracyOk) return null;

  if (geo.status === "denied") {
    return (
      <div className="mt-2.5 rounded-md border border-destructive/40 bg-destructive/5 p-3">
        <p className="flex items-center gap-1.5 text-sm font-bold text-destructive">
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          Konum izni gerekli
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Görevi doğrulamak için tarayıcının konum iznine izin ver.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={geo.retry}
          className="mt-2 min-h-9 gap-1.5 text-xs font-semibold"
        >
          <RotateCw className="size-3.5" aria-hidden="true" />
          Tekrar Dene
        </Button>
      </div>
    );
  }

  if (geo.status === "unsupported") {
    return (
      <div className="mt-2.5 rounded-md border border-destructive/40 bg-destructive/5 p-3">
        <p className="flex items-center gap-1.5 text-sm font-bold text-destructive">
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          Konum hizmeti kullanılamıyor
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Bu tarayıcı GPS konumunu desteklemiyor.
        </p>
      </div>
    );
  }

  if (geo.status === "unavailable") {
    return (
      <div className="mt-2.5 rounded-md border border-destructive/40 bg-destructive/5 p-3">
        <p className="flex items-center gap-1.5 text-sm font-bold text-destructive">
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          Konum alınamadı
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {geo.error?.message ?? "GPS sinyalini kontrol edip tekrar dene."}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={geo.retry}
          className="mt-2 min-h-9 gap-1.5 text-xs font-semibold"
        >
          <RotateCw className="size-3.5" aria-hidden="true" />
          Tekrar Dene
        </Button>
      </div>
    );
  }

  if (geo.status === "requesting" || geo.status === "idle") {
    return (
      <p
        role="status"
        className="mt-2.5 flex items-center gap-2 rounded-md border border-border bg-secondary px-3 py-2 text-xs font-semibold text-muted-foreground"
      >
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
        Konum alınıyor… GPS sinyali bekleniyor.
      </p>
    );
  }

  return null;
}

function SessionStateContent({
  state,
  missionId,
  onExitToMap,
}: {
  state: Exclude<LocalSessionState, "ACTIVE">;
  missionId: string;
  onExitToMap: () => void;
}) {
  const content = {
    EXPIRED: {
      icon: Clock,
      title: "Oturum süresi doldu",
      description:
        "30 dakikalık doğrulama süresi bitti. Görevi yeniden başlatabilirsin.",
      tone: "text-destructive",
    },
    CANCELLED: {
      icon: XCircle,
      title: "Oturum iptal edildi",
      description:
        "Başka bir göreve geçildiği için bu görev oturumu iptal edildi.",
      tone: "text-destructive",
    },
    COMPLETED: {
      icon: CheckCircle2,
      title: "Bu oturum tamamlandı",
      description: "Görev oturumu daha önce tamamlandı.",
      tone: "text-telemetry-success",
    },
    MISSING: {
      icon: AlertCircle,
      title: "Aktif oturum bulunamadı",
      description:
        "Bu görev için aktif bir oturum yok. Görev detayından yeniden başlat.",
      tone: "text-muted-foreground",
    },
  }[state];
  const Icon = content.icon;

  return (
    <div role="status">
      <p className={`flex items-center gap-2 text-base font-bold ${content.tone}`}>
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        {content.title}
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        {content.description}
      </p>
      <div className="mt-3 flex flex-col gap-2">
        <Button asChild className="min-h-11 w-full px-4 text-sm font-bold">
          <Link href={`/missions/${missionId}`}>
            Görev Detayına Dön
            <ArrowRight className="ml-2 size-4" aria-hidden="true" />
          </Link>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onExitToMap}
          className="min-h-10 w-full px-4 text-sm font-semibold"
        >
          Haritaya Dön
        </Button>
      </div>
    </div>
  );
}

function MissionSuccessContent({
  result,
  territorySlug,
  territoryName,
  onExitToMap,
}: {
  result: CompleteMissionResult;
  territorySlug: string;
  territoryName: string;
  onExitToMap: () => void;
}) {
  return (
    <div role="status" aria-live="polite">
      <p className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-telemetry-success">
        <CheckCircle2 className="size-4" aria-hidden="true" />
        Görev tamamlandı
      </p>
      <h3 className="mt-1.5 font-display text-2xl font-bold leading-tight text-foreground">
        {result.mission.title}
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">
        {territoryName} · {result.territory.playerInfluence.toLocaleString("tr-TR")} INF
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <div className="rounded-md border border-telemetry-xp/35 bg-telemetry-xp/10 px-3 py-2.5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-telemetry-xp">
            Kazanılan XP
          </p>
          <p className="mt-1 font-display text-2xl font-bold leading-none tabular-nums text-telemetry-xp">
            +{result.rewards.xp}
          </p>
        </div>
        <div className="rounded-md border border-telemetry-influence/35 bg-telemetry-influence/10 px-3 py-2.5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-telemetry-influence">
            Influence
          </p>
          <p className="mt-1 font-display text-2xl font-bold leading-none tabular-nums text-telemetry-influence">
            +{result.rewards.influence}
          </p>
        </div>
      </div>

      <div className="mt-2.5 space-y-1.5 text-sm">
        <p className="font-semibold text-foreground">
          Seviye {result.player.level}
          {result.player.leveledUp ? (
            <span className="ml-2 text-telemetry-success">
              Seviye atladın
            </span>
          ) : null}
        </p>
        {result.territory.ownerChanged ? (
          <p className="font-semibold text-telemetry-success">
            Bölge artık sende: {result.territory.name}
          </p>
        ) : (
          <p className="text-muted-foreground">
            Bölge etkisi güncellendi.{" "}
            <Link
              href={`/map?territory=${encodeURIComponent(territorySlug)}`}
              className="font-semibold text-primary hover:underline"
            >
              Haritada gör
            </Link>
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-col gap-2">
        <Button
          type="button"
          onClick={onExitToMap}
          className="min-h-11 w-full gap-2 px-4 text-sm font-bold text-background hover:brightness-95"
          style={{ backgroundColor: "#F59E0B", color: "#0B1420" }}
        >
          Haritaya Dön
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
        <Button
          asChild
          variant="outline"
          className="min-h-10 w-full px-4 text-sm font-semibold"
        >
          <Link href="/missions">Görevlere Dön</Link>
        </Button>
      </div>
    </div>
  );
}
