import { config } from "dotenv";
import { ACTIVE_CITY } from "@/lib/city-config";
import { seedDemoPlayers } from "./demo-seed";
import { getDb, missions, territories } from "./index";
import { ESKISEHIR_MISSIONS, ESKISEHIR_TERRITORIES } from "./seed-data";

config({ path: ".env.local" });
config({ path: ".env" });

async function seed() {
  if (process.argv.includes("--reset")) {
    throw new Error(
      "Reset is disabled: the city seed preserves users, ownership, and history. Run `npm run db:seed` to upsert Eskişehir data.",
    );
  }

  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const territoryIds = new Map<string, string>();

    for (const territory of ESKISEHIR_TERRITORIES) {
      const [row] = await tx
        .insert(territories)
        .values({
          cityKey: ACTIVE_CITY.key,
          slug: territory.slug,
          name: territory.name,
          district: territory.district,
          description: territory.description,
          h3Resolution: territory.h3Resolution,
          h3Indexes: territory.h3Indexes,
          centerLat: territory.centerLat,
          centerLng: territory.centerLng,
          radiusMeters: territory.radiusMeters,
          difficulty: territory.difficulty,
          captureThreshold: territory.captureThreshold,
        })
        .onConflictDoUpdate({
          target: territories.slug,
          set: {
            cityKey: ACTIVE_CITY.key,
            name: territory.name,
            district: territory.district,
            description: territory.description,
            h3Resolution: territory.h3Resolution,
            h3Indexes: territory.h3Indexes,
            centerLat: territory.centerLat,
            centerLng: territory.centerLng,
            radiusMeters: territory.radiusMeters,
            difficulty: territory.difficulty,
            captureThreshold: territory.captureThreshold,
          },
        })
        .returning({ id: territories.id, slug: territories.slug });

      territoryIds.set(row.slug, row.id);
    }

    for (const mission of ESKISEHIR_MISSIONS) {
      const territoryId = territoryIds.get(mission.territorySlug);
      if (!territoryId) continue;

      await tx
        .insert(missions)
        .values({
          slug: mission.slug,
          territoryId,
          title: mission.title,
          description: mission.description,
          category: mission.category,
          xpReward: mission.xpReward,
          influenceReward: mission.influenceReward,
          isRepeatable: mission.isRepeatable,
          cooldownMinutes: mission.cooldownMinutes,
          isActive: true,
        })
        .onConflictDoUpdate({
          target: missions.slug,
          set: {
            territoryId,
            title: mission.title,
            description: mission.description,
            category: mission.category,
            xpReward: mission.xpReward,
            influenceReward: mission.influenceReward,
            isRepeatable: mission.isRepeatable,
            cooldownMinutes: mission.cooldownMinutes,
            isActive: true,
          },
        });
    }

    if (process.argv.includes("--no-demo")) {
      return { demo: null };
    }

    const demo = await seedDemoPlayers(tx);
    return { demo };
  });

  console.log(
    `Seeded ${ESKISEHIR_TERRITORIES.length} ${ACTIVE_CITY.city} territories and ${ESKISEHIR_MISSIONS.length} missions. Existing users, ownership, and history were preserved.`,
  );
  if (result.demo) {
    console.log(
      `Seeded ${result.demo.players} demo players (${result.demo.completions} completions, ${result.demo.influences} Influence rows, ${result.demo.activities} activity events, ${result.demo.demoOwnedTerritories} demo-owned territories). Real player data was not modified.`,
    );
  }
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
