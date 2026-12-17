import { z } from "zod";

export const AVATAR_COLOR_OPTIONS = [
  { label: "Amber", value: "#F59E0B" },
  { label: "Cyan", value: "#06B6D4" },
  { label: "Purple", value: "#A855F7" },
  { label: "Emerald", value: "#10B981" },
  { label: "Coral", value: "#F43F5E" },
  { label: "Slate", value: "#E2E8F0" },
] as const;

const allowedColorValues = AVATAR_COLOR_OPTIONS.map((c) => c.value) as [
  string,
  ...string[],
];

export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Görünen ad en az 2 karakter olmalıdır.")
    .max(32, "Görünen ad en fazla 32 karakter olabilir."),
  bio: z
    .string()
    .trim()
    .max(160, "Biyografi en fazla 160 karakter olabilir."),
  avatarColor: z.enum(allowedColorValues, {
    error: "Geçersiz avatar rengi seçildi.",
  }),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
