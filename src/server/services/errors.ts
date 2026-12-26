export type GameErrorCode =
  | "INVALID_REQUEST"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "PROFILE_NOT_FOUND"
  | "MISSION_NOT_FOUND"
  | "TERRITORY_NOT_FOUND"
  | "MISSION_TERRITORY_MISMATCH"
  | "MISSION_INACTIVE"
  | "MISSION_NOT_CHECK_IN"
  | "MISSION_ALREADY_COMPLETED"
  | "MISSION_COOLDOWN"
  | "MISSION_SESSION_REQUIRED"
  | "MISSION_SESSION_EXPIRED"
  | "MISSION_SESSION_CANCELLED"
  | "MISSION_SESSION_COMPLETED"
  | "LOCATION_REQUIRED"
  | "INVALID_COORDINATES"
  | "INVALID_ACCURACY"
  | "LOCATION_ACCURACY_TOO_LOW"
  | "OUT_OF_RANGE"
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
