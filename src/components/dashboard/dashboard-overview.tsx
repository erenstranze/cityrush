import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { MissionWithStatus } from "@/server/services/mission.service";
import type { TerritoryDetail } from "@/server/services/territory.service";
import { getXpRangeForLevel } from "@/lib/game-rules";
import { ACTIVE_CITY } from "@/lib/city-config";

interface DashboardLeaderboard {
  entries: Array<{
    id: string;
    displayName: string;
    xp: number;
    rank: number;
  }>;
  currentUser: { id: string; xp: number; rank: number } | null;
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
  if (!territory) return { label: "Haritadan yeni bir hedef seç.", tone: "text-muted-foreground", difference: null };
  if (territory.viewerStatus.isOwner) {
    return { label: "Bölgeyi koruyorsun.", tone: "text-territory-mine", difference: null };
  }
  if (territory.viewerStatus.isLeading) {
    return { label: "Kontrolü almaya çok yakınsın.", tone: "text-territory-mine", difference: null };
  }
  if (territory.owner) {
    return {
      label: "Rakip kontrolünde.",
      tone: "text-territory-rival",
      difference: Math.max(0, territory.owner.influence - territory.viewerStatus.influenceScore),
    };
  }
  return {
    label: "Sahipsiz bölge.",
    tone: "text-muted-foreground",
    difference: Math.max(0, territory.captureThreshold - territory.viewerStatus.influenceScore),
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
  const playerAhead = currentRank
    ? leaderboard.entries.find((entry) => entry.rank === currentRank.rank - 1)
    : undefined;
  const region = territoryStatus(activeTerritory);
  const mapHref = activeTerritory
    ? `/map?territory=${encodeURIComponent(activeTerritory.slug)}`
    : "/map";

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-6 sm:space-y-10">
      <header className="space-y-4">
        <div>
          <p className="font-mono text-xs font-bold tracking-[.18em] text-primary">
            {ACTIVE_CITY.city.toLocaleUpperCase("tr-TR")}
          </p>
          <h1 className="mt-1.5 text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem]">
            {profile.displayName}, sıradaki hamlen hazır.
          </h1>
        </div>
        <div className="grid max-w-md grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2">
          <span className="row-span-2 font-display text-4xl font-bold leading-none text-primary sm:text-5xl">
            {profile.level}
          </span>
          <p className="text-sm font-semibold sm:text-base">
            Seviye {profile.level + 1}’ya {xpRemaining.toLocaleString("tr-TR")} XP
          </p>
          <div className="col-start-2 h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-label="Sonraki seviyeye XP ilerlemesi" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-telemetry-xp transition-[width]" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </header>

      <section className="overflow-hidden rounded-xl border border-amber-200 bg-card shadow-sm">
        <div className="border-l-4 border-l-telemetry-xp p-5 sm:p-8 lg:p-9">
          <p className="text-sm font-bold text-telemetry-xp sm:text-base">Bugünün hedefi</p>
          {goal ? (
            <>
              <h2 className="mt-3 max-w-3xl text-2xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                {goal.territoryName}
              </h2>
              <p className="mt-1 text-base font-semibold text-muted-foreground sm:text-lg">
                Bölgeyi güçlendir.
              </p>
              <div className="mt-5 flex flex-wrap items-end justify-between gap-5">
                <div>
                  <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    {goal.rewardInfluence > 0 && (
                      <span className="font-display text-3xl font-bold tabular-nums text-telemetry-influence sm:text-4xl">
                        +{goal.rewardInfluence.toLocaleString("tr-TR")} INF
                      </span>
                    )}
                    {goal.rewardXp > 0 && (
                      <span className="font-display text-xl font-bold tabular-nums text-telemetry-xp sm:text-2xl">
                        +{goal.rewardXp.toLocaleString("tr-TR")} XP
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-4 flex max-w-xl items-center gap-3">
                <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-muted-foreground">
                  {goal.progress} / {goal.total} görev
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-amber-100" role="progressbar" aria-label="Bugünün hedefindeki görev ilerlemesi" aria-valuenow={goal.progress} aria-valuemin={0} aria-valuemax={goal.total}>
                  <div className="h-full rounded-full bg-telemetry-xp transition-[width]" style={{ width: `${(goal.progress / goal.total) * 100}%` }} />
                </div>
              </div>
              <Link
                href="/missions"
                className="group mt-6 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-md bg-telemetry-xp px-5 py-3 text-base font-bold text-white transition-colors hover:bg-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-telemetry-xp focus-visible:ring-offset-2 sm:w-auto sm:min-w-56"
              >
                Görevlere Git
                <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </Link>
              <div className="mt-6 divide-y divide-border/70">
                {goal.missions.map((mission) => {
                  const isDone = !mission.isRepeatable && mission.completedCount > 0;
                  return (
                    <div key={mission.id} className="flex min-h-16 items-center justify-between gap-4 py-3">
                      <p className={`text-base font-semibold leading-snug sm:text-lg ${isDone ? "text-muted-foreground" : "text-foreground"}`}>
                        {mission.title}
                      </p>
                      {isDone ? (
                        <span className="shrink-0 text-sm font-semibold text-territory-mine">Tamamlandı</span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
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
                className="group mt-6 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-md bg-telemetry-xp px-5 py-3 text-base font-bold text-white transition-colors hover:bg-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-telemetry-xp focus-visible:ring-offset-2 sm:w-auto sm:min-w-56"
              >
                Haritaya Git
                <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </Link>
            </>
          )}
        </div>
      </section>

      <section className="grid gap-7 border-t border-border pt-6 md:grid-cols-2 md:gap-10">
        <article className="flex flex-col items-start">
          <p className="text-sm font-semibold text-muted-foreground">Şehirdeki yarış</p>
          {currentRank ? (
            <>
              <h2 className="mt-2 font-display text-4xl font-bold leading-none tracking-tight text-territory-mine sm:text-5xl">
                {currentRank.rank === 1 ? "Zirvedesin." : `${currentRank.rank}. sıradasın.`}
              </h2>
              <p className="mt-2 max-w-sm text-base leading-relaxed text-muted-foreground">
                {currentRank.rank === 1
                  ? "Yerini koru."
                  : playerAhead
                    ? `${playerAhead.displayName}’i geçmek için ${Math.max(0, playerAhead.xp - currentRank.xp).toLocaleString("tr-TR")} XP kazan.`
                    : "Sıranı yükseltmek için görevleri tamamla."}
              </p>
            </>
          ) : (
            <>
              <h2 className="mt-2 text-3xl font-bold leading-tight">Yarışa katıl.</h2>
              <p className="mt-2 text-base text-muted-foreground">İlk Eskişehir görevini tamamla.</p>
            </>
          )}
          <Link href={currentRank ? "/leaderboard" : "/missions"} className="mt-5 inline-flex min-h-11 items-center gap-2 text-base font-bold text-territory-mine hover:underline">
            {currentRank ? "Sıralamayı gör" : "Görevlere git"}
            <ArrowRight className="size-5" aria-hidden="true" />
          </Link>
        </article>

        <article className="flex flex-col items-start border-t border-border pt-6 md:border-l md:border-t-0 md:pl-8 md:pt-0">
          {activeTerritory ? (
            <>
              {goal?.territorySlug !== activeTerritory.slug && (
                <h2 className="mt-2 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
                  {activeTerritory.name}
                </h2>
              )}
              <p className={`mt-2 text-base font-semibold ${region.tone}`}>
                {region.difference !== null
                  ? activeTerritory.owner
                    ? `${region.label} ${region.difference.toLocaleString("tr-TR")} INF fark var.`
                    : `Kontrol için ${region.difference.toLocaleString("tr-TR")} INF daha gerekli.`
                  : region.label}
              </p>
            </>
          ) : (
            <>
              <h2 className="mt-2 text-2xl font-bold leading-tight">Bir hedef seç.</h2>
              <p className="mt-2 text-base text-muted-foreground">Şehir haritasını aç.</p>
            </>
          )}
          <Link href={mapHref} className="mt-5 inline-flex min-h-11 items-center gap-2 text-base font-bold text-primary hover:underline">
            Haritada gör <ArrowRight className="size-5" aria-hidden="true" />
          </Link>
        </article>
      </section>
    </div>
  );
}
