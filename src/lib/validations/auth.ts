import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Geçerli bir e-posta adresi giriniz."),
  password: z
    .string()
    .min(1, "Şifre gereklidir.")
    .max(72, "Şifre en fazla 72 karakter olabilir."),
});

export const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Geçerli bir e-posta adresi giriniz."),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Kullanıcı adı en az 3 karakter olmalıdır.")
    .max(20, "Kullanıcı adı en fazla 20 karakter olabilir.")
    .regex(
      /^[a-z0-9_]+$/,
      "Kullanıcı adı yalnızca harf, rakam ve alt çizgi (_) içerebilir.",
    ),
  displayName: z
    .string()
    .trim()
    .min(2, "Görünen ad en az 2 karakter olmalıdır.")
    .max(32, "Görünen ad en fazla 32 karakter olabilir."),
  password: z
    .string()
    .min(8, "Şifre en az 8 karakter olmalıdır.")
    .max(72, "Şifre en fazla 72 karakter olabilir.")
    .regex(
      /^(?=.*[A-Za-z])(?=.*\d).+$/,
      "Şifre en az 1 harf ve 1 rakam içermelidir.",
    ),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
