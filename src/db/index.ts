import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  pgClient: ReturnType<typeof postgres> | undefined;
};

function createPgClient() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL is missing. Set it in .env.local before querying PostgreSQL.",
    );
  }

  // `prepare: false` is required when connecting through Supabase Transaction Pooler (PgBouncer).
  return postgres(databaseUrl, {
    prepare: false,
    max: 10,
    connect_timeout: 8,
  });
}

export function getDb() {
  if (!globalForDb.pgClient) {
    globalForDb.pgClient = createPgClient();
  }
  return drizzle(globalForDb.pgClient, { schema });
}

export type CityRushDb = ReturnType<typeof getDb>;
export * from "./schema";
