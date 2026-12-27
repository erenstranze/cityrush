import { config } from "dotenv";
import {
  assertPlayerProgressResetRequested,
  assertResetConfirmation,
  assertResettableRealAccount,
} from "@/lib/account-reset";
import {
  findResetTargetProfile,
  resetRealAccountProgress,
} from "@/server/services/account-reset.service";

config({ path: ".env.local" });
config({ path: ".env" });

function readArg(flag: string): string | null {
  const index = process.argv.indexOf(flag);
  if (index === -1) return null;
  return process.argv[index + 1] ?? null;
}

async function main() {
  const apply = process.argv.includes("--apply");
  assertPlayerProgressResetRequested({ apply, env: process.env });

  const profileId = readArg("--profile-id");
  const username = readArg("--username");
  const confirmation = readArg("--confirm");

  if (!profileId && !username) {
    throw new Error(
      [
        "Usage: ALLOW_PLAYER_PROGRESS_RESET=true npm run db:reset-player -- --username <username> --confirm RESET:<username> --apply",
        "",
        "Target selection (exactly one):",
        "  --username <username>   reset the profile with this username",
        "  --profile-id <id>       reset the profile with this id",
        "",
        "Confirmation (required, exact token for the target username):",
        "  --confirm RESET:<username>",
        "",
        "Safety gates (required):",
        "  --apply and ALLOW_PLAYER_PROGRESS_RESET=true",
      ].join("\n"),
    );
  }

  const target = await findResetTargetProfile({ profileId: profileId ?? undefined, username: username ?? undefined });
  assertResettableRealAccount(target);
  assertResetConfirmation({
    targetUsername: target.username,
    confirmation,
  });

  const result = await resetRealAccountProgress(target.id);

  console.log(
    `Reset mission progress for ${result.target.displayName} (@${result.target.username}, ${result.target.id}).`,
  );
  console.log(
    `Deleted: ${result.deleted.missionCompletions} completions, ${result.deleted.missionSessions} sessions, ${result.deleted.territoryInfluences} Influence rows, ${result.deleted.activityEvents} activity events, ${result.deleted.notifications} notifications.`,
  );
  console.log(
    `Profile kept; progress set to ${result.profileProgress.xp} XP / level ${result.profileProgress.level}.`,
  );
  console.log(
    `Territories reevaluated: ${result.territoriesReevaluated
      .map(
        (territory) =>
          `${territory.slug} (${territory.ownerId ? `owner ${territory.ownerId}` : "unclaimed"}, ${territory.ownerInfluence} INF)`,
      )
      .join(", ") || "none"}.`,
  );
  // The postgres.js connection pool keeps the event loop alive, so exit
  // explicitly once the reset has been applied (same as the seed CLI).
  process.exit(0);
}

main().catch((error) => {
  console.error("Player progress reset failed:", error.message ?? error);
  process.exit(1);
});
