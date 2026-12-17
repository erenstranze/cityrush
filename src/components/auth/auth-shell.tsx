import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { ACTIVE_CITY } from "@/lib/city-config";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col justify-between px-4 py-8 sm:px-6">
      <header className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-sm font-semibold tracking-tight text-foreground hover:text-territory-mine transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          <Image
            src="/brand/cityrush-mark.png"
            alt=""
            width={32}
            height={32}
            className="size-8 rounded-md object-cover"
            aria-hidden="true"
          />
          <span>CITYRUSH</span>
        </Link>
        <span className="font-mono text-[11px] tracking-wider text-muted-foreground">
          {ACTIVE_CITY.city.toLocaleUpperCase("tr-TR")} · {ACTIVE_CITY.center[1].toFixed(2)}°N {ACTIVE_CITY.center[0].toFixed(2)}°E
        </span>
      </header>

      <section
        aria-labelledby="auth-heading"
        className="mx-auto my-8 w-full max-w-md rounded-lg border border-border bg-card p-6 sm:p-8"
      >
        <div className="mb-6 space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-widest text-territory-mine">
            Operasyon Erişimi
          </p>
          <h1
            id="auth-heading"
            className="text-2xl font-semibold tracking-tight text-foreground"
          >
            {title}
          </h1>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>

        {children}
      </section>

      <footer className="mx-auto w-full max-w-md text-center font-mono text-[11px] text-muted-foreground">
        CityRush Tactical Urban Grid · {ACTIVE_CITY.city} MVP
      </footer>
    </main>
  );
}
