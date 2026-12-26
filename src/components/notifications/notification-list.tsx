"use client";

import { Bell, Check, CheckCheck } from "lucide-react";
import {
  useMarkNotificationsRead,
  useNotifications,
} from "@/hooks/use-cityrush-feeds";

export function NotificationList() {
  const query = useNotifications();
  const mark = useMarkNotificationsRead();

  if (query.isLoading) {
    return (
      <p className="text-sm text-muted-foreground">Bildirimler yükleniyor…</p>
    );
  }

  if (query.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Bildirimler yüklenemedi.
      </p>
    );
  }

  const rows = query.data?.notifications ?? [];
  const unread = rows.filter((row) => !row.isRead).length;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Bell className="size-4" />
          </span>
          <div>
            <p className="font-semibold">Bildirimler</p>
            <p className="text-xs text-muted-foreground">
              {unread ? `${unread} okunmamış güncelleme` : "Hepsi güncel"}
            </p>
          </div>
        </div>
        {unread > 0 && (
          <button
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-xs font-bold hover:bg-secondary disabled:opacity-50"
            disabled={mark.isPending}
            onClick={() => mark.mutate(undefined)}
          >
            <CheckCheck className="size-3.5" />
            Tümünü okundu işaretle
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card px-5 py-12 text-center">
          <Bell className="mx-auto size-6 text-muted-foreground" />
          <p className="mt-3 font-semibold">Yeni güncelleme yok</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Bölge veya seviye değişiklikleri burada görünür.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
          {rows.map((row) => (
            <article
              key={row.id}
              className={`flex items-start justify-between gap-4 border-l-[3px] p-4 ${
                row.isRead
                  ? "border-l-transparent"
                  : "border-l-primary bg-primary/[.08]"
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-semibold">{row.title}</p>
                  {!row.isRead && (
                    <span
                      className="size-1.5 rounded-full bg-primary"
                      aria-label="Okunmamış"
                    />
                  )}
                </div>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {row.message}
                </p>
                <time className="mt-2 block font-mono text-[10px] text-muted-foreground">
                  {new Date(row.createdAt).toLocaleString("tr-TR")}
                </time>
              </div>
              {!row.isRead && (
                <button
                  className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-xs font-bold text-primary hover:bg-primary/10"
                  aria-label="Okundu işaretle"
                  onClick={() => mark.mutate([row.id])}
                >
                  <Check className="size-3.5" />
                  <span className="hidden sm:inline">Okundu</span>
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
