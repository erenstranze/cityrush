import { eq } from "drizzle-orm";
import { getDb, profiles } from "@/db";
import type { UpdateProfileInput } from "@/lib/validations/profile";

export interface AuthenticatedProfile {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
  bio: string;
  xp: number;
  level: number;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

function serializeProfile(
  row: typeof profiles.$inferSelect,
): AuthenticatedProfile {
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    avatarColor: row.avatarColor,
    bio: row.bio,
    xp: row.xp,
    level: row.level,
    isDemo: row.isDemo,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function isUsernameTaken(username: string): Promise<boolean> {
  const db = getDb();
  const existing = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.username, username.toLowerCase()))
    .limit(1);

  return existing.length > 0;
}

export async function getProfileByAuthUserId(
  authUserId: string,
): Promise<AuthenticatedProfile | null> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.authUserId, authUserId))
    .limit(1);

  return row ? serializeProfile(row) : null;
}

export async function updateProfileByAuthUserId(
  authUserId: string,
  input: UpdateProfileInput,
): Promise<AuthenticatedProfile | null> {
  const db = getDb();
  const [updated] = await db
    .update(profiles)
    .set({
      displayName: input.displayName,
      bio: input.bio,
      avatarColor: input.avatarColor,
      updatedAt: new Date(),
    })
    .where(eq(profiles.authUserId, authUserId))
    .returning();

  return updated ? serializeProfile(updated) : null;
}
