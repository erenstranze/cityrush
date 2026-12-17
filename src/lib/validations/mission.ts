import { z } from "zod";

export const missionIdParamSchema = z.object({
  missionId: z.string().uuid("Geçersiz görev kimliği."),
});

export const completeMissionBodySchema = z
  .object({
    territoryId: z.string().uuid("Geçersiz bölge kimliği."),
  })
  .strict();

export type CompleteMissionBodyInput = z.infer<typeof completeMissionBodySchema>;
