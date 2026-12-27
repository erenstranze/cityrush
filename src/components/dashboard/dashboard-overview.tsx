import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { MissionWithStatus } from "@/server/services/mission.service";
import type { TerritoryDetail } from "@/server/services/territory.service";
import { TERRITORY_OWNERSHIP_TOKENS } from "@/lib/design-tokens";
import { getXpRangeForLevel } from "@/lib/game-rules";
import { ACTIVE_CITY } from "@/lib/city-config";

interface DashboardLeaderboard {
  entries: Array<{
    id: string;
    displayName: string;
    xp: number;
    rank: number;
    influence: number;
    ownedTerritories: number;
  }>;
  currentUser: {
    id: string;
    xp: number;
    rank: number;
    influence: number;
    ownedTerritories: number;
    playerAhead: { id: string; displayName: string; xp: number; rank: number } | null;
    xpToAhead: number | null;
  } | null;
}

export interface DashboardGoal {
  territorySlug: string;
  territoryName: string;
  missions: MissionWithStatus[];
  progress: number;
  total: number;
  rewardXp: number;
  rewardInfluence: number;
}

/** Builds a short, actionable plan from existing mission status and rewards. */
export function selectDashboardGoal(
  missions: MissionWithStatus[],
): DashboardGoal | null {
  const byTerritory = new Map<string, MissionWithStatus[]>();
  for (const mission of missions) {
    const group = byTerritory.get(mission.territorySlug) ?? [];
    group.push(mission);
    byTerritory.set(mission.territorySlug, group);
  }

  const candidates = [...byTerritory.values()]
    .map((group) => {
      const completed = group.filter(
        (mission) => !mission.isRepeatable && mission.completedCount > 0,
      );
      const available = group.filter(
        (mission) =>
          mission.canComplete &&
          (mission.isRepeatable || mission.completedCount === 0),
      );
      const hasProgress = completed.length > 0 && available.length > 0;
      const completedForPlan = hasProgress ? [completed[0]] : [];
      const availableForPlan = available.slice(0, 2 - completedForPlan.length);
      const planned = [...completedForPlan, ...availableForPlan];

      return {
        group,
        completedForPlan,
        availableForPlan,
        planned,
        hasProgress,
        rewardInfluence: availableForPlan.reduce(
          (total, mission) => total + mission.influenceReward,
          0,
        ),
      };
    })
    .filter((candidate) => candidate.availableForPlan.length > 0)
    .sort(
      (a, b) =>
        Number(b.hasProgress) - Number(a.hasProgress) ||
        b.availableForPlan.length - a.availableForPlan.length ||
        b.rewardInfluence - a.rewardInfluence ||
        a.group[0].territoryName.localeCompare(b.group[0].territoryName, "tr"),
    );

  const selected = candidates[0];
  if (!selected) return null;

  return {
    territorySlug: selected.group[0].territorySlug,
    territoryName: selected.group[0].territoryName,
    missions: selected.planned,
    progress: selected.completedForPlan.length,
    total: selected.planned.length,
    rewardXp: selected.availableForPlan.reduce(
      (total, mission) => total + mission.xpReward,
      0,
    ),
    rewardInfluence: selected.rewardInfluence,
  };
}

function territoryStatus(territory: TerritoryDetail | null) {
  if (!territory) {
    return {
      label: "Haritadan yeni bir hedef seç.",
      tone: "text-muted-foreground",
      difference: null,
    };
  }
  if (territory.viewerStatus.isOwner) {
    return {
      label: "Bölgeyi koruyorsun.",
      tone: "text-territory-mine",
      difference: null,
    };
  }
  if (territory.viewerStatus.isLeading) {
    return {
      label: "Kontrolü almaya çok yakınsın.",
      tone: "text-territory-mine",
      difference: null,
    };
  }
  if (territory.owner) {
    return {
      label: "Rakip kontrolünde.",
      tone: "text-territory-rival",
      difference: Math.max(
        0,
        territory.owner.influence - territory.viewerStatus.influenceScore,
      ),
    };
  }
  return {
    label: "Sahipsiz bölge.",
    tone: "text-muted-foreground",
    difference: Math.max(
      0,
      territory.captureThreshold - territory.viewerStatus.influenceScore,
    ),
  };
}

export function DashboardOverview({
  profile,
  leaderboard,
  missions,
  activeTerritory,
}: {
  profile: { displayName: string; level: number; xp: number };
  leaderboard: DashboardLeaderboard;
  missions: MissionWithStatus[];
  activeTerritory: TerritoryDetail | null;
}) {
  const goal = selectDashboardGoal(missions);
  const range = getXpRangeForLevel(profile.level);
  const xpRemaining = Math.max(0, range.nextLevelTargetXp - profile.xp);
  const progress = Math.min(
    100,
    Math.max(
      0,
      ((profile.xp - range.currentLevelFloorXp) /
        (range.nextLevelTargetXp - range.currentLevelFloorXp)) *
        100,
    ),
  );
  const currentRank = leaderboard.currentUser;
  const playerAhead =
    currentRank?.playerAhead ??
    (currentRank
      ? leaderboard.entries.find(
          (entry) => entry.rank === currentRank.rank - 1,
        ) ?? null
      : null);
  const xpToAhead = currentRank
    ? currentRank.xpToAhead ??
      (playerAhead ? Math.max(0, playerAhead.xp - currentRank.xp) : null)
    : null;
  const region = territoryStatus(activeTerritory);
  const goalStatusLine = goal
    ? activeTerritory && activeTerritory.slug === goal.territorySlug
      ? activeTerritory.viewerStatus.isOwner
        ? "Bölgeni güçlendir."
        : activeTerritory.owner
          ? `${activeTerritory.owner.displayName} kontrolündeki bölgeyi ele geçir.`
          : "Sahipsiz bölgeyi kontrol altına al."
      : "Bölgeyi güçlendir."
    : null;
  const mapHref = activeTerritory
    ? `/map?territory=${encodeURIComponent(activeTerritory.slug)}`
    : "/map";
  const territoryColor = activeTerritory
    ? TERRITORY_OWNERSHIP_TOKENS[activeTerritory.ownershipState].hex
    : TERRITORY_OWNERSHIP_TOKENS.neutral.hex;
  const territoryProgress = activeTerritory?.viewerStatus.progressPct ?? 0;
  const regionSummary =
    region.difference !== null
      ? activeTerritory?.owner
        ? `${region.label} ${region.difference.toLocaleString("tr-TR")} INF fark var.`
        : `Kontrol için ${region.difference.toLocaleString("tr-TR")} INF daha gerekli.`
      : region.label;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-6 sm:space-y-8">
      <header className="flex flex-col gap-5 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[.18em] text-primary">
            {ACTIVE_CITY.city.toLocaleUpperCase("tr-TR")}
          </p>
          <h1 className="mt-1.5 text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-[2.6rem]">
            {profile.displayName}, sıradaki hamlen hazır.
          </h1>
        </div>
        <div className="w-full shrink-0 sm:w-64">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-display text-3xl font-bold leading-none text-primary">
              {profile.level}
            </span>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Seviye {profile.level} · {profile.xp.toLocaleString("tr-TR")} XP
            </span>
          </div>
          <p className="mt-2 text-sm font-semibold text-foreground">
            Sonraki seviyeye {xpRemaining.toLocaleString("tr-TR")} XP
          </p>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-secondary"
            role="progressbar"
            aria-label="Sonraki seviyeye XP ilerlemesi"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-telemetry-xp transition-[width]"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-12 xl:gap-8">
        <section className="overflow-hidden rounded-xl border border-border bg-card xl:col-span-7">
          <div className="border-l-4 border-l-telemetry-xp p-5 sm:p-7">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[.16em] text-telemetry-xp">
              Bugünün hedefi
            </p>
            {goal ? (
              <>
                <div className="mt-3 flex flex-wrap items-end justify-between gap-x-5 gap-y-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-3xl font-bold leading-none tracking-tight sm:text-5xl">
                      {goal.territoryName}
                    </h2>
                    <p className="mt-2 text-base font-semibold text-muted-foreground">
                      {goalStatusLine ?? "Bölgeyi güçlendir."}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    {goal.rewardInfluence > 0 ? (
                      <span className="font-display text-2xl font-bold tabular-nums text-telemetry-influence sm:text-3xl">
                        +{goal.rewardInfluence.toLocaleString("tr-TR")} INF
                      </span>
                    ) : null}
                    {goal.rewardXp > 0 ? (
                      <span className="font-display text-xl font-bold tabular-nums text-telemetry-xp sm:text-2xl">
                        +{goal.rewardXp.toLocaleString("tr-TR")} XP
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-3">
                  <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-muted-foreground">
                    {goal.progress} / {goal.total} görev
                  </span>
                  <div
                    className="h-2 flex-1 overflow-hidden rounded-full bg-telemetry-xp/15"
                    role="progressbar"
                    aria-label="Bugünün hedefindeki görev ilerlemesi"
                    aria-valuenow={goal.progress}
                    aria-valuemin={0}
                    aria-valuemax={goal.total}
                  >
                    <div
                      className="h-full rounded-full bg-telemetry-xp transition-[width]"
                      style={{
                        width: `${(goal.progress / goal.total) * 100}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="mt-4 divide-y divide-border border-t border-border">
                  {goal.missions.map((mission) => {
                    const isDone =
                      !mission.isRepeatable && mission.completedCount > 0;
                    return (
                      <div
                        key={mission.id}
                        className="flex min-h-14 items-center justify-between gap-4 py-3"
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-semibold leading-snug sm:text-base ${
                              isDone
                                ? "text-muted-foreground"
                                : "text-foreground"
                            }`}
                          >
                            {mission.title}
                          </p>
                          <p className="mt-1 font-mono text-[10px] font-semibold tabular-nums text-muted-foreground">
                            +{mission.xpReward} XP · +{mission.influenceReward}{" "}
                            INF
                          </p>
                        </div>
                        {isDone ? (
                          <span className="shrink-0 text-xs font-semibold text-territory-mine">
                            Tamamlandı
                          </span>
                        ) : (
                          <span className="shrink-0 rounded border border-border px-2 py-1 font-mono text-[10px] font-semibold text-muted-foreground">
                            Sırada
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <Link
                  href="/missions"
                  className="group mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-telemetry-xp px-5 py-3 text-base font-bold text-background transition-colors hover:bg-telemetry-xp/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-telemetry-xp focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-auto sm:min-w-48"
                >
                  GÖREVE GİT
                  <ArrowRight
                    className="size-5 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </>
            ) : (
              <>
                <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                  Şu an hazır görev yok.
                </h2>
                <p className="mt-2 text-base text-muted-foreground">
                  Haritada yeni bir bölge seçebilirsin.
                </p>
                <Link
                  href="/map"
                  className="group mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-telemetry-xp px-5 py-3 text-base font-bold text-background transition-colors hover:bg-telemetry-xp/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-telemetry-xp focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-auto sm:min-w-48"
                >
                  Haritaya Git
                  <ArrowRight
                    className="size-5 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </>
            )}
          </div>
        </section>

        <aside className="space-y-6 xl:col-span-5 xl:pt-1">
          <section className="border-l-2 border-l-territory-mine pl-4">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[.16em] text-muted-foreground">
              Haritadaki durumun
            </p>
            {activeTerritory ? (
              <>
                <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h2 className="font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
                    {activeTerritory.name}
                  </h2>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {activeTerritory.district}
                  </span>
                </div>
                <p className={`mt-1 text-sm font-semibold ${region.tone}`}>
                  {regionSummary}
                </p>
                <div className="mt-4 flex items-center justify-between gap-3 font-mono text-[11px] font-semibold tabular-nums text-muted-foreground">
                  <span>
                    {activeTerritory.viewerStatus.influenceScore.toLocaleString(
                      "tr-TR",
                    )}{" "}
                    INF
                  </span>
                  <span>
                    Hedef{" "}
                    {activeTerritory.captureThreshold.toLocaleString("tr-TR")}{" "}
                    INF
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Bölge etki ilerlemesi"
                  aria-valuenow={territoryProgress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary"
                >
                  <div
                    className="h-full rounded-full transition-[width]"
                    style={{
                      width: `${territoryProgress}%`,
                      backgroundColor: territoryColor,
                    }}
                  />
                </div>
              </>
            ) : (
              <>
                <h2 className="mt-1.5 font-display text-2xl font-bold leading-tight">
                  Bir hedef seç.
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Şehir haritasını aç ve bölgeni seç.
                </p>
              </>
            )}
            <Link
              href={mapHref}
              className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            >
              Haritada gör
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </section>

          <section className="border-l-2 border-l-border pl-4">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[.16em] text-muted-foreground">
              Şehirdeki yarış
            </p>
            {currentRank ? (
              <>
                <div className="mt-1.5 flex flex-wrap items-end gap-x-3 gap-y-1">
                  <p className="font-display text-4xl font-bold leading-none tabular-nums text-territory-mine sm:text-5xl">
                    Şehirde #{currentRank.rank}
                  </p>
                  <div className="pb-0.5">
                    <p className="text-sm font-bold text-foreground">
                      {currentRank.rank === 1
                        ? "Zirvedesin."
                        : `${currentRank.rank}. sıradasın.`}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] font-semibold tabular-nums text-territory-mine">
                      {currentRank.ownedTerritories.toLocaleString("tr-TR")} bölge ·{" "}
                      <span className="text-telemetry-influence">
                        {currentRank.influence.toLocaleString("tr-TR")} INF
                      </span>
                    </p>
                  </div>
                </div>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                  {currentRank.rank === 1
                    ? "Yerini korumak için görevlere devam et."
                    : playerAhead
                      ? `${playerAhead.displayName} önünde; aradaki ${(
                          xpToAhead ?? 0
                        ).toLocaleString("tr-TR")} XP farkı kapatmak için görev kazan.`
                      : "Sıranı yükseltmek için görevleri tamamla."}
                </p>
              </>
            ) : (
              <>
                <h2 className="mt-1.5 font-display text-2xl font-bold leading-tight">
                  Yarışa katıl.
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  İlk Eskişehir görevini tamamla.
                </p>
              </>
            )}
            <Link
              href={currentRank ? "/leaderboard" : "/missions"}
              className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            >
              {currentRank ? "Sıralamayı gör" : "Görevlere git"}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
