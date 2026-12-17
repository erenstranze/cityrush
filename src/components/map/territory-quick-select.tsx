"use client";

import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { TERRITORY_OWNERSHIP_TOKENS } from "@/lib/design-tokens";
import { ACTIVE_CITY } from "@/lib/city-config";
import { cn } from "@/lib/utils";
import type { TerritoryListItem } from "@/server/services/territory.service";

interface TerritoryQuickSelectProps {
  territories: TerritoryListItem[];
  selectedSlug: string | null;
  onSelect: (territory: TerritoryListItem) => void;
}

export function TerritoryQuickSelect({
  territories,
  selectedSlug,
  onSelect,
}: TerritoryQuickSelectProps) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr");
    if (!q) return territories;
    return territories.filter(
      (t) =>
        t.name.toLocaleLowerCase("tr").includes(q) ||
        t.district.toLocaleLowerCase("tr").includes(q),
    );
  }, [query, territories]);

  return (
    <div className="w-64 sm:w-72 rounded-lg border border-border bg-card shadow-sm">
      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={query}
          onFocus={() => setExpanded(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setExpanded(true);
          }}
          placeholder="Bölge seç (Adalar, Odunpazarı...)"
          aria-label={`${ACTIVE_CITY.city} bölgelerinde ara veya seç`}
          className="h-9 border-0 bg-transparent pl-8 pr-8 text-xs focus-visible:ring-0"
        />
        {expanded || query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setExpanded(false);
            }}
            aria-label="Bölge listesini kapat"
            className="absolute right-2 rounded p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {expanded ? (
        <ul
          role="listbox"
          aria-label={`${ACTIVE_CITY.city} bölgeleri`}
          className="max-h-56 overflow-y-auto border-t border-border p-1"
        >
          {filtered.length === 0 ? (
            <li className="px-2.5 py-2 text-xs text-muted-foreground">
              Eşleşen bölge bulunamadı.
            </li>
          ) : (
            filtered.map((territory) => {
              const token =
                TERRITORY_OWNERSHIP_TOKENS[territory.ownershipState];
              const isSelected = territory.slug === selectedSlug;
              return (
                <li key={territory.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelect(territory);
                      setExpanded(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? "bg-accent text-foreground"
                        : "text-foreground/90 hover:bg-secondary",
                    )}
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <span
                        className="size-2 rounded-full shrink-0"
                        style={{ backgroundColor: token.hex }}
                        aria-hidden="true"
                      />
                      <span className="font-medium truncate">
                        {territory.name}
                      </span>
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground shrink-0 ml-2">
                      {territory.ownerName ?? "Sahipsiz"}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      ) : null}
    </div>
  );
}
