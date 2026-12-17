import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, notifications } from "@/db";
import type { DbExecutor } from "@/server/services/activity.service";
import type { NotificationType } from "@/types/game";

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  territorySlug?: string | null;
}

export async function createNotification(
  executor: DbExecutor,
  input: CreateNotificationInput,
) {
  const [created] = await executor
    .insert(notifications)
    .values({
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      territorySlug: input.territorySlug ?? null,
    })
    .returning();

  return created;
}

export async function getNotificationsForUser(userId: string, limit = 25) {
  const db = getDb();
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
}

export async function markNotificationsRead(
  userId: string,
  notificationIds?: string[],
) {
  const db = getDb();
  const condition =
    notificationIds && notificationIds.length > 0
      ? and(
          eq(notifications.userId, userId),
          inArray(notifications.id, notificationIds),
        )
      : and(
          eq(notifications.userId, userId),
          eq(notifications.isRead, false),
        );

  return db
    .update(notifications)
    .set({ isRead: true })
    .where(condition)
    .returning({ id: notifications.id });
}
