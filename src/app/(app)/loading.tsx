import { Skeleton } from "@/components/ui/skeleton";

/**
 * Instant loading boundary for client-side navigations between app routes.
 * The shared `(app)` layout stays mounted, so its own Suspense boundary is
 * above the re-render scope during navigation; this boundary sits below it.
 */
export default function AppLoading() {
  return (
    <div className="space-y-6" role="status" aria-label="Sayfa yükleniyor">
      <div className="space-y-2 border-b border-border pb-5">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-4 w-56 max-w-full" />
      </div>
      <div className="grid gap-6 xl:grid-cols-12">
        <Skeleton className="h-72 rounded-xl xl:col-span-7" />
        <div className="space-y-6 xl:col-span-5">
          <Skeleton className="h-32 rounded-lg" />
          <Skeleton className="h-32 rounded-lg" />
        </div>
      </div>
      <span className="sr-only">Yükleniyor…</span>
    </div>
  );
}
