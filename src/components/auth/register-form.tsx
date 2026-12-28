"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerSchema, type RegisterInput } from "@/lib/validations/auth";

export function RegisterForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: "",
      username: "",
      displayName: "",
      password: "",
    },
  });

  async function onSubmit(values: RegisterInput) {
    setServerError(null);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(values),
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        if (payload?.fieldErrors) {
          for (const [field, messages] of Object.entries(
            payload.fieldErrors as Record<string, string[] | undefined>,
          )) {
            if (messages?.[0] && field in values) {
              setError(field as keyof RegisterInput, { message: messages[0] });
            }
          }
        }
        setServerError(
          payload?.error ?? "Kayıt oluşturulamadı. Lütfen tekrar deneyin.",
        );
        return;
      }

      if (payload?.needsEmailConfirmation) {
        setConfirmationSent(true);
        return;
      }

      router.push(payload?.redirectTo ?? "/dashboard");
      router.refresh();
    } catch {
      setServerError("Sunucuya bağlanılamadı. Lütfen tekrar deneyin.");
    }
  }

  if (confirmationSent) {
    return (
      <div
        role="status"
        className="space-y-4 rounded-md border border-telemetry-success/40 bg-telemetry-success/10 p-4 text-sm"
      >
        <div className="flex items-start gap-2.5">
          <CheckCircle2
            className="mt-0.5 size-5 shrink-0 text-telemetry-success"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-medium text-foreground">
              Hesabınız başarıyla oluşturuldu
            </p>
            <p className="text-muted-foreground">
              Giriş yapabilmek için e-posta adresinize gönderilen doğrulama
              bağlantısını onaylayın, ardından giriş ekranına geçin.
            </p>
          </div>
        </div>
        <Button asChild className="w-full">
          <Link href="/login">Giriş Sayfasına Git</Link>
        </Button>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="register-email">E-posta</Label>
        <Input
          id="register-email"
          type="email"
          autoComplete="email"
          placeholder="oyuncu@example.com"
          disabled={isSubmitting}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "register-email-error" : undefined}
          {...register("email")}
        />
        {errors.email ? (
          <p id="register-email-error" className="text-xs text-destructive">
            {errors.email.message}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="register-username">Kullanıcı Adı</Label>
          <Input
            id="register-username"
            type="text"
            autoComplete="username"
            placeholder="oyuncu_06"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.username)}
            aria-describedby={
              errors.username ? "register-username-error" : "register-username-hint"
            }
            {...register("username")}
          />
          {errors.username ? (
            <p id="register-username-error" className="text-xs text-destructive">
              {errors.username.message}
            </p>
          ) : (
            <p
              id="register-username-hint"
              className="text-[11px] text-muted-foreground"
            >
              3–20 karakter, a-z, 0-9, _
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="register-display-name">Görünen Ad</Label>
          <Input
            id="register-display-name"
            type="text"
            autoComplete="name"
            placeholder="Oyuncu"
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.displayName)}
            aria-describedby={
              errors.displayName ? "register-display-name-error" : undefined
            }
            {...register("displayName")}
          />
          {errors.displayName ? (
            <p
              id="register-display-name-error"
              className="text-xs text-destructive"
            >
              {errors.displayName.message}
            </p>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="register-password">Şifre</Label>
        <Input
          id="register-password"
          type="password"
          autoComplete="new-password"
          placeholder="En az 8 karakter, harf ve rakam"
          disabled={isSubmitting}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={
            errors.password ? "register-password-error" : "register-password-hint"
          }
          {...register("password")}
        />
        {errors.password ? (
          <p id="register-password-error" className="text-xs text-destructive">
            {errors.password.message}
          </p>
        ) : (
          <p
            id="register-password-hint"
            className="text-[11px] text-muted-foreground"
          >
            En az 8 karakter, en az 1 harf ve 1 rakam içermelidir.
          </p>
        )}
      </div>

      <Button
        type="submit"
        disabled={isSubmitting}
        className="w-full font-medium"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
            Hesap Oluşturuluyor...
          </>
        ) : (
          <>
            Hesap Oluştur
            <ArrowRight className="ml-2 size-4" aria-hidden="true" />
          </>
        )}
      </Button>

      <p className="pt-2 text-center text-sm text-muted-foreground">
        Zaten hesabın var mı?{" "}
        <Link
          href="/login"
          className="font-medium text-territory-mine hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          Giriş Yap
        </Link>
      </p>
    </form>
  );
}
