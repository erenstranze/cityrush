"use client";

import { ArrowUpRight, MapPinned } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useLeaderboard } from "@/hooks/use-cityrush-feeds";
import { ACTIVE_CITY } from "@/lib/city-config";

export function LeaderboardTable({
  initialProfileId,
}: {
  initialProfileId: string;
}) {
  const [period, setPeriod] = useState<"all" | "week">("all");
  const query = useLeaderboard(period);

  if (query.isLoading) {
    return (
      <p className="text-sm text-muted-foreground">Sıralama yükleniyor…</p>
    );
  }

  if (query.isError || !query.data) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Sıralama yüklenemedi.
      </p>
    );
  }

  const rows = query.data.entries;
  const bestScore = Math.max(rows[0]?.xp ?? 0, 1);
  const serverCurrent = query.data.currentUser;
  const fallbackRow = rows.find((row) => row.id === initialProfileId) ?? null;
  const current =
    serverCurrent ??
    (fallbackRow
      ? {
          id: fallbackRow.id,
          username: fallbackRow.username,
          displayName: fallbackRow.displayName,
          level: fallbackRow.level,
          xp: fallbackRow.xp,
          influence: fallbackRow.influence,
          ownedTerritories: fallbackRow.ownedTerritories,
          rank: fallbackRow.rank,
          playerAhead: null,
          xpToAhead: null,
        }
      : null);
  const currentGapLabel = current
    ? current.playerAhead
      ? `Önündeki: ${current.playerAhead.displayName} · ${(current.xpToAhead ?? 0).toLocaleString("tr-TR")} XP fark`
      : "Şehirde zirvedesin."
    : null;

  return (
    <section className="space-y-5">
      <div className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[.18em] text-primary">
              Canlı şehir rekabeti
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight">
              {ACTIVE_CITY.city} kontrol sıralaması
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Sahadaki XP üretimi, Influence ve bölge kontrolüne göre pilotları karşılaştır.
            </p>
          </div>
          <div className="min-w-56 rounded-lg border border-primary/30 bg-primary/10 p-3">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Senin pozisyonun
            </p>
            <p className="mt-1 font-display text-4xl font-bold leading-none text-primary">
              {current ? `#${current.rank}` : "—"}
            </p>
            <p className="mt-1 font-mono text-xs font-bold tabular-nums text-telemetry-xp">
              {current?.xp.toLocaleString("tr-TR") ?? 0} XP
            </p>
            {current ? (
              <>
                <p className="mt-2 font-mono text-[10px] font-semibold tabular-nums text-muted-foreground">
                  {current.ownedTerritories.toLocaleString("tr-TR")} bölge ·{" "}
                  <span className="text-telemetry-influence">
                    {current.influence.toLocaleString("tr-TR")} INF
                  </span>
                </p>
                <p className="mt-1.5 text-xs font-semibold leading-snug text-foreground">
                  {currentGapLabel}
                </p>
              </>
            ) : (
              <p className="mt-1.5 text-xs font-semibold text-muted-foreground">
                İlk görevini tamamlayıp yarışa katıl.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-lg border border-border bg-card p-1"
          role="tablist"
          aria-label="Sıralama dönemi"
        >
          {(["all", "week"] as const).map((value) => (
            <button
              key={value}
              role="tab"
              aria-selected={period === value}
              onClick={() => setPeriod(value)}
              className={`rounded-md px-4 py-2 text-sm font-bold transition-colors ${
                period === value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              {value === "all" ? "Tüm zamanlar" : "Bu hafta"}
            </button>
          ))}
        </div>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          <MapPinned className="size-3.5 text-territory-team" />
          {ACTIVE_CITY.city} · {rows.length} pilot
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_5.5rem] items-center gap-3 border-b border-border bg-secondary/70 px-4 py-2.5 font-mono text-[9px] font-bold uppercase tracking-[.16em] text-muted-foreground sm:grid-cols-[4rem_minmax(0,1fr)_5.5rem_6.5rem_7.5rem_7rem]">
          <span>Sıra</span>
          <span>Pilot</span>
          <span className="hidden sm:block">Level</span>
          <span className="hidden text-right sm:block">Bölge</span>
          <span className="hidden text-right sm:block">Influence</span>
          <span className="text-right">XP</span>
        </div>
        {rows.map((row) => {
          const isCurrent = row.id === initialProfileId;
          const rankClass =
            row.rank === 1
              ? "border-primary bg-primary text-primary-foreground"
              : row.rank === 2
                ? "border-territory-team/30 bg-territory-team/15 text-territory-team"
                : row.rank === 3
                  ? "border-territory-rival/30 bg-territory-rival/15 text-territory-rival"
                  : "border-border bg-secondary text-muted-foreground";
          const barClass =
            row.rank === 1
              ? "bg-primary"
              : row.rank === 2
                ? "bg-territory-team"
                : row.rank === 3
                  ? "bg-territory-rival"
                  : "bg-territory-rival/60";

          return (
            <div
              key={row.id}
              className={`grid grid-cols-[2.75rem_minmax(0,1fr)_5.5rem] items-center gap-3 border-b border-border px-4 py-3.5 last:border-0 sm:grid-cols-[4rem_minmax(0,1fr)_5.5rem_6.5rem_7.5rem_7rem] ${
                isCurrent
                  ? "sticky bottom-0 z-10 border-y border-l-2 border-l-primary border-y-primary/30 bg-primary/10"
                  : "bg-card hover:bg-secondary/60"
              }`}
            >
              <span
                className={`flex size-9 items-center justify-center rounded-md border font-mono text-xs font-black ${rankClass}`}
              >
                #{row.rank}
              </span>
              <div className="min-w-0">
                <p className="truncate font-bold">
                  {row.displayName}
                  {isCurrent && (
                    <span className="ml-2 rounded bg-primary px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-primary-foreground">
                      Sen
                    </span>
                  )}
                </p>
                <p className="truncate font-mono text-[10px] text-muted-foreground">
                  @{row.username}
                </p>
                <p className="mt-1 font-mono text-[10px] font-semibold tabular-nums text-muted-foreground sm:hidden">
                  LV {row.level} · {row.ownedTerritories.toLocaleString("tr-TR")} bölge ·{" "}
                  <span className="text-telemetry-influence">
                    {row.influence.toLocaleString("tr-TR")} INF
                  </span>
                </p>
                {isCurrent && current?.playerAhead ? (
                  <p className="mt-1 text-[11px] font-semibold leading-snug text-primary">
                    Önündeki: {current.playerAhead.displayName} ·{" "}
                    {(current.xpToAhead ?? 0).toLocaleString("tr-TR")} XP fark
                  </p>
                ) : null}
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-secondary">
                  <div
                    className={`h-full rounded-full ${barClass}`}
                    style={{
                      width: `${Math.max(
                        row.xp ? 5 : 0,
                        Math.min(100, (row.xp / bestScore) * 100),
                      )}%`,
                    }}
                  />
                </div>
              </div>
              <span className="hidden font-mono text-xs font-semibold text-muted-foreground sm:block">
                LV {row.level}
              </span>
              <span className="hidden text-right font-mono text-sm font-bold tabular-nums text-territory-mine sm:block">
                {row.ownedTerritories.toLocaleString("tr-TR")}
              </span>
              <span className="hidden text-right font-mono text-sm font-bold tabular-nums text-telemetry-influence sm:block">
                {row.influence.toLocaleString("tr-TR")}
              </span>
              <span className="text-right font-mono text-sm font-black tabular-nums text-telemetry-xp">
                {row.xp.toLocaleString("tr-TR")}
                <span className="ml-1 text-[9px]">XP</span>
              </span>
            </div>
          );
        })}
        {rows.length === 0 && (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Bu dönemde henüz puan yok.
          </div>
        )}
      </div>

      <Link
        href="/map"
        className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-4 py-2.5 text-sm font-bold transition-colors hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <MapPinned className="size-4" />
        Haritada mücadele et
        <ArrowUpRight className="size-4" />
      </Link>
    </section>
  );
}
