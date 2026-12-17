import { config } from "dotenv";
import fs from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

config({ path: ".env.local" });
config({ path: ".env" });

async function applySupabaseMigrations() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required in .env.local");
  }

  const sql = postgres(databaseUrl, { prepare: false, max: 1 });
  const migrationsDir = path.resolve(process.cwd(), "supabase/migrations");

  try {
    const entries = await fs.readdir(migrationsDir);
    const sqlFiles = entries.filter((name) => name.endsWith(".sql")).sort();

    for (const file of sqlFiles) {
      const fullPath = path.join(migrationsDir, file);
      const content = await fs.readFile(fullPath, "utf8");
      console.log(`Applying ${file}...`);
      await sql.unsafe(content);
      console.log(`Applied ${file}`);
    }

    console.log("All Supabase SQL migrations applied successfully.");
  } finally {
    await sql.end();
  }
}

applySupabaseMigrations().catch((err) => {
  console.error("Failed to apply Supabase SQL migrations:", err);
  process.exit(1);
});
