export type GameErrorCode =
  | "INVALID_REQUEST"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "PROFILE_NOT_FOUND"
  | "MISSION_NOT_FOUND"
  | "TERRITORY_NOT_FOUND"
  | "MISSION_TERRITORY_MISMATCH"
  | "MISSION_INACTIVE"
  | "MISSION_ALREADY_COMPLETED"
  | "MISSION_COOLDOWN"
  | "INTERNAL_ERROR";

export class GameServiceError extends Error {
  readonly code: GameErrorCode;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: GameErrorCode,
    status: number,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "GameServiceError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}
