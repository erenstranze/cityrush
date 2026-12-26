import { relations, sql } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const territoryDifficultyEnum = pgEnum("territory_difficulty", [
  "EASY",
  "MEDIUM",
  "HARD",
]);

export const missionCategoryEnum = pgEnum("mission_category", [
  "EXPLORE",
  "CHECK_IN",
  "TACTICAL",
]);

export const missionSessionStatusEnum = pgEnum("mission_session_status", [
  "ACTIVE",
  "COMPLETED",
  "CANCELLED",
  "EXPIRED",
]);

export const activityTypeEnum = pgEnum("activity_type", [
  "MISSION_COMPLETED",
  "TERRITORY_CAPTURED",
  "LEVEL_UP",
  "USER_JOINED",
]);

export const notificationTypeEnum = pgEnum("notification_type", [
  "TERRITORY_LOST",
  "TERRITORY_CAPTURED",
  "LEVEL_UP",
  "SYSTEM",
]);

/**
 * Public player profile table managed by Drizzle.
 * Real players link to Supabase `auth.users` via `authUserId` (configured in SQL migration).
 * Seed/demo players have `isDemo = true` and `authUserId = null` so they can be cleanly reset.
 */
export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authUserId: uuid("auth_user_id").unique(),
    username: text("username").notNull().unique(),
    displayName: text("display_name").notNull(),
    avatarColor: text("avatar_color").notNull().default("#F59E0B"),
    bio: text("bio").notNull().default(""),
    xp: integer("xp").notNull().default(0),
    level: integer("level").notNull().default(1),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("profiles_xp_idx").on(table.xp),
    index("profiles_is_demo_idx").on(table.isDemo),
  ],
);

/**
 * City territory zones composed of contiguous H3 hex clusters.
 * `ownerId` reflects the current controlling player (highest influence >= captureThreshold).
 */
export const territories = pgTable(
  "territories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cityKey: text("city_key").notNull().default("eskisehir"),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    district: text("district").notNull(),
    description: text("description").notNull(),
    h3Resolution: integer("h3_resolution").notNull().default(9),
    h3Indexes: text("h3_indexes").array().notNull(),
    centerLat: doublePrecision("center_lat").notNull(),
    centerLng: doublePrecision("center_lng").notNull(),
    radiusMeters: integer("radius_meters").notNull().default(650),
    difficulty: territoryDifficultyEnum("difficulty")
      .notNull()
      .default("MEDIUM"),
    captureThreshold: integer("capture_threshold").notNull().default(300),
    ownerId: uuid("owner_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    ownerInfluence: integer("owner_influence").notNull().default(0),
    capturedAt: timestamp("captured_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("territories_owner_idx").on(table.ownerId),
    index("territories_district_idx").on(table.district),
    index("territories_city_key_idx").on(table.cityKey),
  ],
);

/**
 * Per-player influence accumulated inside each territory.
 * Ownership transfers when a challenger passes both `captureThreshold` and the incumbent leader.
 */
export const territoryInfluences = pgTable(
  "territory_influences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    territoryId: uuid("territory_id")
      .notNull()
      .references(() => territories.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    influenceScore: integer("influence_score").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("territory_influences_territory_user_uidx").on(
      table.territoryId,
      table.userId,
    ),
    index("territory_influences_leaderboard_idx").on(
      table.territoryId,
      table.influenceScore,
    ),
    index("territory_influences_user_idx").on(table.userId),
  ],
);

export const missions = pgTable(
  "missions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    territoryId: uuid("territory_id")
      .notNull()
      .references(() => territories.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    category: missionCategoryEnum("category").notNull().default("EXPLORE"),
    xpReward: integer("xp_reward").notNull(),
    influenceReward: integer("influence_reward").notNull(),
    isRepeatable: boolean("is_repeatable").notNull().default(false),
    cooldownMinutes: integer("cooldown_minutes"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("missions_territory_idx").on(table.territoryId)],
);

export const missionCompletions = pgTable(
  "mission_completions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    missionId: uuid("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "cascade" }),
    earnedXp: integer("earned_xp").notNull(),
    earnedInfluence: integer("earned_influence").notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("mission_completions_user_mission_idx").on(
      table.userId,
      table.missionId,
    ),
    index("mission_completions_mission_idx").on(table.missionId),
  ],
);

export const missionSessions = pgTable(
  "mission_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    missionId: uuid("mission_id")
      .notNull()
      .references(() => missions.id, { onDelete: "cascade" }),
    territoryId: uuid("territory_id")
      .notNull()
      .references(() => territories.id, { onDelete: "cascade" }),
    status: missionSessionStatusEnum("status").notNull().default("ACTIVE"),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    lastLatitude: doublePrecision("last_latitude"),
    lastLongitude: doublePrecision("last_longitude"),
    lastAccuracyMeters: doublePrecision("last_accuracy_meters"),
    lastLocationAt: timestamp("last_location_at", { withTimezone: true }),
  },
  (table) => [
    index("mission_sessions_user_status_idx").on(table.userId, table.status),
    index("mission_sessions_mission_idx").on(table.missionId),
    index("mission_sessions_expires_at_idx").on(table.expiresAt),
    uniqueIndex("mission_sessions_one_active_per_user_uidx")
      .on(table.userId)
      .where(sql`${table.status} = 'ACTIVE'`),
  ],
);

export const activityEvents = pgTable(
  "activity_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    territoryId: uuid("territory_id").references(() => territories.id, {
      onDelete: "set null",
    }),
    missionId: uuid("mission_id").references(() => missions.id, {
      onDelete: "set null",
    }),
    type: activityTypeEnum("type").notNull(),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("activity_events_created_at_idx").on(table.createdAt),
    index("activity_events_actor_idx").on(table.actorId),
    index("activity_events_territory_idx").on(table.territoryId),
    index("activity_events_mission_idx").on(table.missionId),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    type: notificationTypeEnum("type").notNull(),
    title: text("title").notNull(),
    message: text("message").notNull(),
    territorySlug: text("territory_slug"),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("notifications_user_unread_idx").on(
      table.userId,
      table.isRead,
      table.createdAt,
    ),
  ],
);

// Relations
export const profilesRelations = relations(profiles, ({ many }) => ({
  ownedTerritories: many(territories),
  influences: many(territoryInfluences),
  completions: many(missionCompletions),
  missionSessions: many(missionSessions),
  activities: many(activityEvents),
  notifications: many(notifications),
}));

export const territoriesRelations = relations(territories, ({ one, many }) => ({
  owner: one(profiles, {
    fields: [territories.ownerId],
    references: [profiles.id],
  }),
  influences: many(territoryInfluences),
  missions: many(missions),
  missionSessions: many(missionSessions),
  activities: many(activityEvents),
}));

export const territoryInfluencesRelations = relations(
  territoryInfluences,
  ({ one }) => ({
    territory: one(territories, {
      fields: [territoryInfluences.territoryId],
      references: [territories.id],
    }),
    user: one(profiles, {
      fields: [territoryInfluences.userId],
      references: [profiles.id],
    }),
  }),
);

export const missionsRelations = relations(missions, ({ one, many }) => ({
  territory: one(territories, {
    fields: [missions.territoryId],
    references: [territories.id],
  }),
  completions: many(missionCompletions),
  sessions: many(missionSessions),
}));

export const missionSessionsRelations = relations(
  missionSessions,
  ({ one }) => ({
    user: one(profiles, {
      fields: [missionSessions.userId],
      references: [profiles.id],
    }),
    mission: one(missions, {
      fields: [missionSessions.missionId],
      references: [missions.id],
    }),
    territory: one(territories, {
      fields: [missionSessions.territoryId],
      references: [territories.id],
    }),
  }),
);

export const missionCompletionsRelations = relations(
  missionCompletions,
  ({ one }) => ({
    user: one(profiles, {
      fields: [missionCompletions.userId],
      references: [profiles.id],
    }),
    mission: one(missions, {
      fields: [missionCompletions.missionId],
      references: [missions.id],
    }),
  }),
);

export const activityEventsRelations = relations(activityEvents, ({ one }) => ({
  actor: one(profiles, {
    fields: [activityEvents.actorId],
    references: [profiles.id],
  }),
  territory: one(territories, {
    fields: [activityEvents.territoryId],
    references: [territories.id],
  }),
  mission: one(missions, {
    fields: [activityEvents.missionId],
    references: [missions.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(profiles, {
    fields: [notifications.userId],
    references: [profiles.id],
  }),
}));
