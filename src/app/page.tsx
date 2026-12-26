import Link from "next/link";
import Image from "next/image";
import { io } from "next/cache";
import { Suspense } from "react";
import { ESKISEHIR_MISSIONS, ESKISEHIR_TERRITORIES } from "@/db/seed-data";
import { ACTIVE_CITY } from "@/lib/city-config";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { hasPublicSupabaseEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function HomeAuthActions() {
  let isAuthenticated = false;

  if (hasPublicSupabaseEnv()) {
    await io();
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isAuthenticated = Boolean(user);
  }

  return (
    <div className="flex flex-wrap gap-3">
      {isAuthenticated ? (
        <Button asChild>
          <Link href="/dashboard">Dashboard&apos;a Devam Et</Link>
        </Button>
      ) : (
        <>
          <Button asChild>
            <Link href="/login">Giriş Yap</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/register">Kayıt Ol</Link>
          </Button>
        </>
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center gap-6 px-4 py-8 sm:px-6 sm:py-16">
      <div className="space-y-4 rounded-lg border border-border bg-card p-6 sm:p-8">
        <Image
          src="/illustrations/eskisehir-cityrush-hero.png"
          alt="Eskişehir tramvayı, Porsuk çevresi ve şehir territory haritasını gösteren CityRush illüstrasyonu"
          width={1774}
          height={887}
          priority
          sizes="(max-width: 640px) calc(100vw - 80px), 736px"
          className="h-auto w-full overflow-hidden rounded-md border border-border"
        />
        <p className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-territory-mine">
          <Image
            src="/brand/cityrush-mark.png"
            alt=""
            width={24}
            height={24}
            className="size-6 rounded object-cover"
            aria-hidden="true"
          />
          CityRush · Eskişehir
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {ACTIVE_CITY.city} Sokak Hakimiyeti
        </h1>
        <p className="text-sm text-muted-foreground">
          Görevleri tamamla, bölgeleri ele geçir ve şehir sıralamasında
          yükselmek için sahaya çık.
        </p>

        <div className="grid grid-cols-2 gap-3 border-y border-border py-4 font-mono text-xs">
          <div>
            <span className="text-muted-foreground">Bölgeler:</span>{" "}
            <span>{ESKISEHIR_TERRITORIES.length} {ACTIVE_CITY.city} bölgesi</span>
          </div>
          <div>
            <span className="text-muted-foreground">Görevler:</span>{" "}
            <span>{ESKISEHIR_MISSIONS.length} aktif görev</span>
          </div>
        </div>

        <Suspense fallback={<Skeleton className="h-9 w-48" />}>
          <HomeAuthActions />
        </Suspense>
      </div>
    </main>
  );
}
