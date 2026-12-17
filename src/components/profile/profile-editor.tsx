"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Check, Loader2, Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useProfile,
  useUpdateProfile,
  type ProfileQueryResponse,
} from "@/hooks/use-profile";
import { getXpRangeForLevel } from "@/lib/game-rules";
import { cn } from "@/lib/utils";
import {
  AVATAR_COLOR_OPTIONS,
  updateProfileSchema,
  type UpdateProfileInput,
} from "@/lib/validations/profile";

const AVATAR_COLOR_LABELS: Record<(typeof AVATAR_COLOR_OPTIONS)[number]["label"], string> = {
  Amber: "Kehribar",
  Cyan: "Turkuaz",
  Purple: "Mor",
  Emerald: "Zümrüt",
  Coral: "Mercan",
  Slate: "Gri",
};

export function ProfileEditor({
  initialData,
}: {
  initialData: ProfileQueryResponse;
}) {
  const { data } = useProfile(initialData);
  const updateProfile = useUpdateProfile();
  const [savedNotice, setSavedNotice] = useState(false);

  const profile = data?.profile ?? initialData.profile;

  const {
    register,
    handleSubmit,
    setValue,
    control,
    reset,
    formState: { errors, isDirty },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      displayName: profile.displayName,
      bio: profile.bio,
      avatarColor: profile.avatarColor,
    },
  });

  useEffect(() => {
    reset({
      displayName: profile.displayName,
      bio: profile.bio,
      avatarColor: profile.avatarColor,
    });
  }, [profile.avatarColor, profile.bio, profile.displayName, reset]);

  const selectedColor = useWatch({ control, name: "avatarColor" }) ?? profile.avatarColor;
  const bioLength = (useWatch({ control, name: "bio" }) ?? "").length;
  const xpBounds = getXpRangeForLevel(profile.level);
  const levelSpan = Math.max(
    1,
    xpBounds.nextLevelTargetXp - xpBounds.currentLevelFloorXp,
  );
  const levelProgressPct = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        ((profile.xp - xpBounds.currentLevelFloorXp) / levelSpan) * 100,
      ),
    ),
  );

  const xpToNextLevel = Math.max(0, xpBounds.nextLevelTargetXp - profile.xp);
  const nextLevel = profile.level + 1;

  async function onSubmit(values: UpdateProfileInput) {
    setSavedNotice(false);
    try {
      await updateProfile.mutateAsync(values);
      setSavedNotice(true);
      toast.success("Profil bilgilerin güncellendi.");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Profil güncellenemedi.";
      toast.error(message);
    }
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-4">
        <h1 className="font-display text-3xl font-bold tracking-tight">Oyuncu Profili</h1>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="border-border bg-card lg:col-span-5">
          <CardContent className="space-y-6 pt-2">
            <div className="flex items-start gap-4">
              <div
                className="flex size-20 shrink-0 items-center justify-center rounded-xl border border-border font-display text-2xl font-bold text-background"
                style={{ backgroundColor: selectedColor }}
                aria-hidden="true"
              >
                {profile.displayName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="break-words font-display text-2xl font-bold leading-tight tracking-tight text-foreground">
                  {profile.displayName}
                </p>
                <p className="break-all text-sm font-medium text-muted-foreground">
                  @{profile.username}
                </p>
                {profile.bio.trim() ? (
                  <p className="line-clamp-3 pt-1 text-sm leading-relaxed text-muted-foreground">
                    {profile.bio}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-border pt-5">
              <div>
                <p className="text-sm font-semibold text-muted-foreground">Toplam XP</p>
                <p className="mt-1 font-display text-4xl font-bold tabular-nums text-telemetry-xp">
                  {profile.xp.toLocaleString("tr-TR")} <span className="text-xl">XP</span>
                </p>
              </div>
              <span className="rounded-md bg-primary px-3 py-2 font-display text-base font-bold text-primary-foreground">
                Seviye {profile.level}
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm font-semibold tabular-nums">
                <span className="text-foreground">Seviye {nextLevel}’ya {xpToNextLevel.toLocaleString("tr-TR")} XP kaldı</span>
                <span className="text-muted-foreground">
                  {profile.xp.toLocaleString("tr-TR")} / {xpBounds.nextLevelTargetXp.toLocaleString("tr-TR")} XP
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={levelProgressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Seviye ilerleme durumu"
                className="h-2 w-full overflow-hidden rounded-full bg-secondary"
              >
                <div
                  className="h-full bg-telemetry-xp transition-all duration-300"
                  style={{ width: `${levelProgressPct}%` }}
                />
              </div>
            </div>

          </CardContent>
        </Card>

        {/* Server-Authoritative Profile Edit Form */}
        <Card className="border-border bg-card lg:col-span-7">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-medium">
              Profil Bilgilerini Düzenle
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onSubmit)}
              noValidate
              className="space-y-5"
            >
              {updateProfile.isError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
                >
                  <AlertCircle
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{updateProfile.error.message}</span>
                </div>
              ) : null}

              {savedNotice && !isDirty ? (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-md border border-telemetry-success/40 bg-telemetry-success/10 px-3 py-2 text-xs text-telemetry-success"
                >
                  <Check className="size-4 shrink-0" aria-hidden="true" />
                <span>Profilin güncellendi.</span>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="profile-username">Kullanıcı Adı</Label>
                <div className="relative">
                  <Input
                    id="profile-username"
                    value={`@${profile.username}`}
                    disabled
                    readOnly
                    className="pr-9 font-mono text-muted-foreground"
                  />
                  <Lock
                    className="absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-display-name">Görünen Ad</Label>
                <Input
                  id="profile-display-name"
                  type="text"
                  disabled={updateProfile.isPending}
                  aria-invalid={Boolean(errors.displayName)}
                  aria-describedby={
                    errors.displayName
                      ? "profile-display-name-error"
                      : undefined
                  }
                  {...register("displayName")}
                />
                {errors.displayName ? (
                  <p
                    id="profile-display-name-error"
                    className="text-xs text-destructive"
                  >
                    {errors.displayName.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="profile-bio">Biyografi</Label>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    {bioLength} / 160
                  </span>
                </div>
                <textarea
                  id="profile-bio"
                  rows={3}
                  disabled={updateProfile.isPending}
                  placeholder="Favori şehir bölgelerini veya oyun tarzını paylaş..."
                  aria-invalid={Boolean(errors.bio)}
                  aria-describedby={errors.bio ? "profile-bio-error" : undefined}
                  className={cn(
                    "flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
                    errors.bio && "border-destructive",
                  )}
                  {...register("bio")}
                />
                {errors.bio ? (
                  <p id="profile-bio-error" className="text-xs text-destructive">
                    {errors.bio.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label>Avatar Rengi</Label>
                <div
                  role="group"
                  aria-label="Avatar rengi seçimi"
                  className="flex flex-wrap gap-3"
                >
                  {AVATAR_COLOR_OPTIONS.map((option) => {
                    const active = selectedColor === option.value;
                    const colorLabel = AVATAR_COLOR_LABELS[option.label];
                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={updateProfile.isPending}
                        aria-pressed={active}
                        aria-label={`Avatar rengi: ${colorLabel}`}
                        title={colorLabel}
                        onClick={() =>
                          setValue("avatarColor", option.value, {
                            shouldDirty: true,
                            shouldValidate: true,
                          })
                        }
                        className={cn(
                          "size-9 rounded-full border-2 border-white shadow-sm ring-1 ring-border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                          active
                            ? "ring-2 ring-primary ring-offset-2"
                            : "hover:scale-105",
                        )}
                        style={{ backgroundColor: option.value }}
                      >
                        <span className="sr-only">{colorLabel}</span>
                      </button>
                    );
                  })}
                </div>
                {errors.avatarColor ? (
                  <p className="text-xs text-destructive">
                    {errors.avatarColor.message}
                  </p>
                ) : null}
              </div>

              <div className="flex justify-end border-t border-border pt-4">
                <Button
                  type="submit"
                  disabled={updateProfile.isPending || !isDirty}
                  className="min-h-11 px-5 text-sm font-bold"
                >
                  {updateProfile.isPending ? (
                    <>
                      <Loader2
                        className="mr-2 size-4 animate-spin"
                        aria-hidden="true"
                      />
                      Kaydediliyor...
                    </>
                  ) : (
                    "Değişiklikleri Kaydet"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
