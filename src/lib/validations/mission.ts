import { z } from "zod";

export const missionIdParamSchema = z.object({
  missionId: z.string().uuid("Geçersiz görev kimliği."),
});

const checkInLocationBodySchema = z
  .object({
    latitude: z.number().finite().min(-90).max(90),
    longitude: z.number().finite().min(-180).max(180),
    accuracy: z.number().finite().min(0),
  })
  .strict();

const legacyCompleteMissionBodySchema = z
  .object({
    territoryId: z.string().uuid("Geçersiz bölge kimliği."),
  })
  .strict();

/**
 * CHECK_IN requests carry ONLY the live GPS fix (`latitude`, `longitude`,
 * `accuracy`). Legacy EXPLORE/TACTICAL direct completion keeps its
 * `{ territoryId }` payload. Any mixed or extra field (distance, inRange,
 * XP, Influence, target, territoryId alongside GPS, ...) is rejected.
 */
export const completeMissionBodySchema = z.union([
  checkInLocationBodySchema,
  legacyCompleteMissionBodySchema,
]);

export type CompleteMissionBodyInput = z.infer<typeof completeMissionBodySchema>;
