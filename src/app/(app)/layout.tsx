import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getProfileByAuthUserId } from "@/server/services/profile.service";

function AppShellSkeleton() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-border md:bg-sidebar p-4 space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </aside>
      <main className="flex-1 p-6">
        <Skeleton className="h-8 w-48 mb-6" />
        <Skeleton className="h-40 w-full" />
      </main>
    </div>
  );
}

async function AuthenticatedAppShell({ children }: { children: ReactNode }) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  const profile = await getProfileByAuthUserId(user.id);

  if (!profile) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
        <div className="rounded-lg border border-border bg-card p-6 space-y-2">
          <h1 className="text-lg font-semibold">
            Profil Senkronizasyonu Bekleniyor
          </h1>
          <p className="text-sm text-muted-foreground">
            Hesabınız doğrulandı ancak oyuncu profiliniz henüz bulunamadı.
            Lütfen sayfayı yenileyin veya yeniden giriş yapın.
          </p>
        </div>
      </main>
    );
  }

  return (
    <AppShell
      initialProfile={{
        profile,
        email: user.email ?? null,
      }}
    >
      {children}
    </AppShell>
  );
}

export default function ProtectedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <AuthenticatedAppShell>{children}</AuthenticatedAppShell>
    </Suspense>
  );
}
