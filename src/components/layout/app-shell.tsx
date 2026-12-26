"use client";

import {
  Activity,
  LayoutDashboard,
  Map,
  Target,
  Trophy,
  User,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LogoutButton } from "@/components/layout/logout-button";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { useCityRushRealtime } from "@/hooks/use-cityrush-realtime";
import { useProfile, type ProfileQueryResponse } from "@/hooks/use-profile";
import { getXpRangeForLevel } from "@/lib/game-rules";
import { ACTIVE_CITY } from "@/lib/city-config";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", shortLabel: "Panel", icon: LayoutDashboard },
  { href: "/map", label: "Map", shortLabel: "Harita", icon: Map },
  { href: "/missions", label: "Missions", shortLabel: "Görev", icon: Target },
  { href: "/leaderboard", label: "Leaderboard", shortLabel: "Sıra", icon: Trophy },
  { href: "/activity", label: "Activity", shortLabel: "Akış", icon: Activity },
  { href: "/profile", label: "Profile", shortLabel: "Profil", icon: User },
] as const;

interface AppShellProps {
  initialProfile: ProfileQueryResponse;
  children: ReactNode;
}

export function AppShell({ initialProfile, children }: AppShellProps) {
  const pathname = usePathname();
  const isMapRoute = pathname === "/map" || pathname.startsWith("/map/");
  const { data } = useProfile(initialProfile);
  const profile = data?.profile ?? initialProfile.profile;
  const xpRange = getXpRangeForLevel(profile.level);
  const levelProgress = Math.min(100, Math.max(0,
    ((profile.xp - xpRange.currentLevelFloorXp) /
      (xpRange.nextLevelTargetXp - xpRange.currentLevelFloorXp)) * 100,
  ));

  useCityRushRealtime(profile.id);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className={cn("hidden md:flex md:shrink-0 md:flex-col md:border-r md:border-border md:bg-sidebar", isMapRoute ? "md:w-56" : "md:w-64")}>
        <div className="flex h-[4.5rem] items-center justify-between border-b border-sidebar-border px-5">
          <Link
            href="/dashboard"
              className="inline-flex items-center gap-3 font-semibold tracking-tight text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            >
            <Image
              src="/brand/cityrush-mark.png"
              alt=""
              width={36}
              height={36}
              className="size-9 rounded-lg object-cover"
              aria-hidden="true"
            />
            <span><span className="block text-[15px] leading-none">CITYRUSH</span><span className="mt-1 block font-mono text-[9px] font-semibold tracking-[.19em] text-muted-foreground">TERRITORY LEAGUE</span></span>
          </Link>
          <span className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            {ACTIVE_CITY.cityCode}
          </span>
        </div>

        <nav
          aria-label="Ana navigasyon"
          className="flex-1 space-y-1 px-3 py-5"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "group flex items-center gap-3 rounded-md border-l-2 px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-transparent text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border bg-secondary/50 p-4 space-y-3">
          <Link
            href="/profile"
            className="block rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold text-background" style={{ backgroundColor: profile.avatarColor }} aria-hidden="true">{profile.displayName.slice(0, 2).toUpperCase()}</span>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-foreground">{profile.displayName}</p><p className="truncate font-mono text-[10px] text-muted-foreground">@{profile.username}</p></div>
              <span className="rounded bg-primary px-1.5 py-1 font-mono text-[10px] font-bold text-primary-foreground">LV {profile.level}</span>
            </div>
            <div className="mt-3 flex items-center justify-between font-mono text-[10px]"><span className="font-bold uppercase tracking-wider text-telemetry-xp">{profile.xp} XP</span><span className="text-muted-foreground">{xpRange.nextLevelTargetXp} NEXT</span></div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={levelProgress} aria-valuemin={0} aria-valuemax={100} aria-label="Sonraki seviyeye ilerleme"><div className="h-full rounded-full bg-telemetry-xp transition-all" style={{ width: `${levelProgress}%` }}/></div>
          </Link>

          <LogoutButton variant="sidebar" />
          <div className="flex items-center gap-2"><NotificationBell/><Link href="/notifications" className="text-sm text-muted-foreground hover:text-foreground">Bildirimler</Link></div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-sidebar px-4 md:hidden">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 font-semibold tracking-tight text-foreground"
        >
          <Image
            src="/brand/cityrush-mark.png"
            alt=""
            width={28}
            height={28}
            className="size-7 rounded object-cover"
            aria-hidden="true"
          />
          <span className="text-sm">CITYRUSH</span>
        </Link>

        <div className="flex items-center gap-2">
          <NotificationBell />
          <Link
            href="/profile"
            className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1 font-mono text-xs tabular-nums"
          >
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: profile.avatarColor }}
              aria-hidden="true"
            />
            <span className="text-territory-mine font-semibold">
              LVL {profile.level}
            </span>
            <span className="font-semibold text-telemetry-xp">{profile.xp} XP</span>
          </Link>
          <LogoutButton variant="icon" />
        </div>
      </header>

      {/* Main Content Area */}
      <main
        className={cn(
          "flex-1 min-w-0",
          isMapRoute
            ? "flex flex-col min-h-0 h-[calc(100dvh-3.5rem)] pb-14 md:pb-0 md:h-screen overflow-hidden"
            : "pb-20 md:pb-0",
        )}
      >
        {isMapRoute ? (
          <div className="flex w-full flex-1 min-h-0">{children}</div>
        ) : (
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobil navigasyon"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-border bg-sidebar md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "text-territory-mine"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              <span className="truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
