export const PLAYER_PROGRESS_RESET_ENV = "ALLOW_PLAYER_PROGRESS_RESET";

export interface ResetTargetCandidate {
  id: string;
  username: string;
  displayName: string;
  isDemo: boolean;
  authUserId: string | null;
}

export function confirmationTokenForUsername(username: string): string {
  return `RESET:${username}`;
}

/**
 * Gate that must pass before the reset CLI even opens a database connection.
 * The reset is intentionally CLI/admin-only: there is no web route for it.
 */
export function assertPlayerProgressResetRequested(input: {
  apply: boolean;
  env?: Record<string, string | undefined>;
}): void {
  if (!input.apply) {
    throw new Error(
      "Reset is not applied. Re-run with --apply, --confirm RESET:<username>, and ALLOW_PLAYER_PROGRESS_RESET=true.",
    );
  }

  const env = input.env ?? process.env;
  if (env[PLAYER_PROGRESS_RESET_ENV] !== "true") {
    throw new Error(
      `Set ${PLAYER_PROGRESS_RESET_ENV}=true to authorize a player progress reset.`,
    );
  }
}

export function assertResetConfirmation(input: {
  targetUsername: string;
  confirmation: string | null | undefined;
}): void {
  const expected = confirmationTokenForUsername(input.targetUsername);
  if (input.confirmation !== expected) {
    throw new Error(
      `Confirmation does not match. Expected --confirm ${expected}.`,
    );
  }
}

/**
 * Only a real, auth-backed player account can be reset. Demo seed players and
 * orphan profiles are rejected so demo/other data cannot be targeted by mistake.
 */
export function assertResettableRealAccount(
  target: ResetTargetCandidate | null | undefined,
): asserts target is ResetTargetCandidate {
  if (!target) {
    throw new Error("Target player profile was not found.");
  }
  if (target.isDemo || !target.authUserId) {
    throw new Error(
      `Refusing to reset "${target.username}": only real authenticated player accounts can be reset.`,
    );
  }
}
