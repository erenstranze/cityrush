"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useNotifications } from "@/hooks/use-cityrush-feeds";

export function NotificationBell() {
  const query = useNotifications();
  const unread =
    query.data?.notifications.filter((item) => !item.isRead).length ?? 0;

  return (
    <Link
      href="/notifications"
      aria-label={`Bildirimler${unread ? `, ${unread} okunmamış` : ""}`}
      className="relative inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted"
    >
      <Bell className="size-4" aria-hidden="true" />
      {unread > 0 ? (
        <span className="absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
