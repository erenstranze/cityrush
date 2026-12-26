"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Check, Loader2, Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useProfile,
  useUpdateProfile,
  type ProfileQueryResponse,
} from "@/hooks/use-profile";
import { ACTIVE_CITY } from "@/lib/city-config";
import { getXpRangeForLevel } from "@/lib/game-rules";
import { cn } from "@/lib/utils";
import {
  AVATAR_COLOR_OPTIONS,
  updateProfileSchema,
  type UpdateProfileInput,
} from "@/lib/validations/profile";

const AVATAR_COLOR_LABELS: Record<
  (typeof AVATAR_COLOR_OPTIONS)[number]["label"],
  string
> = {
  Amber: "Kehribar",
  Cyan: "Turkuaz",
  Purple: "Mor",
  Emerald: "Zümrüt",
  Coral: "Mercan",
  Slate: "Gri",
};

const AVATAR_DARK_TEXT = "#0B1420";
const AVATAR_LIGHT_TEXT = "#FFFFFF";

function getAvatarTextColor(hexColor: string) {
  const match = /^#([0-9a-f]{6})$/i.exec(hexColor);
  if (!match) {
    return AVATAR_LIGHT_TEXT;
  }

  const value = Number.parseInt(match[1], 16);
  const channels = [
    (value >> 16) & 255,
    (value >> 8) & 255,
    value & 255,
  ];
  const [r, g, b] = channels.map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const darkLuminance = 0.015;
  const contrastWithDark =
    (luminance + 0.05) / (darkLuminance + 0.05);
  const contrastWithLight = 1.05 / (luminance + 0.05);

  return contrastWithDark >= contrastWithLight
    ? AVATAR_DARK_TEXT
    : AVATAR_LIGHT_TEXT;
}

export function ProfileEditor({
  initialData,
  cityRank,
  ownedTerritoryCount,
}: {
  initialData: ProfileQueryResponse;
  cityRank: number | null;
  ownedTerritoryCount: number;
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

  const selectedColor =
    useWatch({ control, name: "avatarColor" }) ?? profile.avatarColor;
  const bioLength = (useWatch({ control, name: "bio" }) ?? "").length;
  const avatarTextColor = getAvatarTextColor(selectedColor);
  const initials = profile.displayName.slice(0, 2).toLocaleUpperCase("tr-TR");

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
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">
      <header className="border-b border-border pb-4">
        <p className="game-section-label">
          Oyuncu Kartı · {ACTIVE_CITY.city}
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
          Oyuncu Profili
        </h1>
      </header>

      <div className="grid gap-6 xl:grid-cols-12 xl:items-start">
        <section
          aria-label="Oyuncu özeti"
          className="overflow-hidden rounded-xl border border-border bg-card xl:col-span-7"
        >
          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:p-7">
            <div
              className="flex size-20 shrink-0 items-center justify-center rounded-2xl border border-border font-display text-3xl font-bold sm:size-24 sm:text-4xl"
              style={{
                backgroundColor: selectedColor,
                color: avatarTextColor,
              }}
              aria-hidden="true"
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="break-words font-display text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">
                {profile.displayName}
              </h2>
              <p className="mt-1 break-all font-mono text-sm font-medium text-muted-foreground">
                @{profile.username}
              </p>
              {profile.bio.trim() ? (
                <p className="mt-3 line-clamp-3 max-w-prose text-sm leading-relaxed text-muted-foreground">
                  {profile.bio}
                </p>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  Henüz bir biyografi eklemedin.
                </p>
              )}
            </div>
          </div>

          <div className="border-t border-border bg-secondary/35 px-5 py-5 sm:px-7 sm:py-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="game-section-label">Seviye</p>
                <p className="mt-1 font-display text-5xl font-bold leading-none text-primary sm:text-6xl">
                  {profile.level}
                </p>
              </div>
              <div className="text-right">
                <p className="game-section-label">Toplam XP</p>
                <p className="mt-1 font-display text-4xl font-bold leading-none tabular-nums text-telemetry-xp sm:text-5xl">
                  {profile.xp.toLocaleString("tr-TR")}
                  <span className="ml-1 font-display text-lg font-bold sm:text-xl">
                    XP
                  </span>
                </p>
              </div>
            </div>
            <div className="mt-5 space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm font-semibold">
                <span className="text-foreground">
                  Sonraki seviyeye{" "}
                  {xpToNextLevel.toLocaleString("tr-TR")} XP kaldı
                </span>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {profile.xp.toLocaleString("tr-TR")} /{" "}
                  {xpBounds.nextLevelTargetXp.toLocaleString("tr-TR")} XP
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={levelProgressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Seviye ilerleme durumu"
                className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
              >
                <div
                  className="h-full rounded-full bg-telemetry-xp transition-all duration-300"
                  style={{ width: `${levelProgressPct}%` }}
                />
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-2 divide-x divide-border border-t border-border">
            <div className="px-5 py-4 sm:px-7 sm:py-5">
              <dt className="game-section-label">Şehir sıralaması</dt>
              <dd className="mt-1.5 font-display text-3xl font-bold leading-none tabular-nums text-territory-mine sm:text-4xl">
                {cityRank ? `#${cityRank}` : "—"}
              </dd>
              <dd className="mt-1.5 text-xs font-medium text-muted-foreground">
                {cityRank
                  ? `${ACTIVE_CITY.city} · tüm zamanlar`
                  : "Henüz sıralanmadı"}
              </dd>
            </div>
            <div className="px-5 py-4 sm:px-7 sm:py-5">
              <dt className="game-section-label">Kontrol edilen bölge</dt>
              <dd className="mt-1.5 font-display text-3xl font-bold leading-none tabular-nums text-territory-team sm:text-4xl">
                {ownedTerritoryCount.toLocaleString("tr-TR")}
              </dd>
              <dd className="mt-1.5 text-xs font-medium text-muted-foreground">
                {ownedTerritoryCount > 0
                  ? `${ACTIVE_CITY.city} bölgeleri`
                  : "Henüz bölgen yok"}
              </dd>
            </div>
          </dl>
        </section>

        <section
          aria-labelledby="profile-edit-heading"
          className="rounded-xl border border-border bg-card xl:col-span-5"
        >
          <div className="border-b border-border px-5 py-4 sm:px-6">
            <h2
              id="profile-edit-heading"
              className="text-lg font-bold tracking-tight"
            >
              Profilini Düzenle
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Görünen adını, biyografini ve avatar rengini güncelle.
            </p>
          </div>

          <div className="p-5 sm:p-6">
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
                  className="flex items-center gap-2 rounded-md border border-telemetry-success/40 bg-telemetry-success/10 px-3 py-2 text-sm text-telemetry-success"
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
                  className="flex flex-wrap gap-2.5"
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
                          "size-10 rounded-full border border-border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
                          active
                            ? "ring-2 ring-primary ring-offset-2"
                            : "hover:scale-105",
                        )}
                        style={{ backgroundColor: option.value }}
                      />
                    );
                  })}
                </div>
                {errors.avatarColor ? (
                  <p className="text-xs text-destructive">
                    {errors.avatarColor.message}
                  </p>
                ) : null}
              </div>

              <div className="flex border-t border-border pt-5">
                <Button
                  type="submit"
                  disabled={updateProfile.isPending || !isDirty}
                  className="min-h-11 w-full px-5 text-sm font-bold sm:ml-auto sm:w-auto"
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
          </div>
        </section>
      </div>
    </div>
  );
}
