import { z } from "zod";

export const territorySlugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Geçersiz bölge slug değeri.")
    .max(60, "Geçersiz bölge slug değeri.")
    .regex(/^[a-z0-9-]+$/, "Bölge slug yalnızca küçük harf, rakam ve tire içerebilir."),
});
