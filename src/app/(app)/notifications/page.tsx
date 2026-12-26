import type { Metadata } from "next";
import { NotificationList } from "@/components/notifications/notification-list";

export const metadata: Metadata = {
  title: "Bildirimler | CityRush",
};

export default function NotificationsPage() {
  return (
    <div className="space-y-5">
      <header className="border-l-4 border-primary pl-4">
        <p className="game-section-label">Bildirim merkezi</p>
        <h1 className="text-3xl font-bold tracking-tight">Bildirimler</h1>
      </header>
      <NotificationList />
    </div>
  );
}
