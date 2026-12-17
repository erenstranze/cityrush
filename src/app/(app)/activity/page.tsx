import type { Metadata } from "next";
import { ActivityFeed } from "@/components/activity/activity-feed";

export const metadata: Metadata = { title: "Şehir Günlüğü | CityRush" };

export default function ActivityPage() {
  return (
    <div className="space-y-5">
      <header className="border-l-4 border-territory-team pl-4">
        <p className="game-section-label">Canlı şehir akışı</p>
        <h1 className="text-3xl font-bold tracking-tight">Şehir Günlüğü</h1>
        <p className="mt-1 text-base text-muted-foreground">Şehirde neler olduğunu takip et.</p>
      </header>
      <ActivityFeed />
    </div>
  );
}
