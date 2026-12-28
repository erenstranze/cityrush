"use client";

import { Loader2, LocateFixed, Minus, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ACTIVE_CITY } from "@/lib/city-config";

interface MapControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onLocate: () => void;
  isLocating?: boolean;
}

export function MapControls({
  onZoomIn,
  onZoomOut,
  onReset,
  onLocate,
  isLocating = false,
}: MapControlsProps) {
  return (
    <div
      role="group"
      aria-label="Harita kontrolleri"
      className="flex flex-col gap-1.5 rounded-lg border border-border bg-card/95 p-1.5"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onZoomIn}
        aria-label="Yakınlaştır"
        title="Yakınlaştır"
        className="h-8 w-8 text-foreground hover:bg-accent"
      >
        <Plus className="size-4" aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onZoomOut}
        aria-label="Uzaklaştır"
        title="Uzaklaştır"
        className="h-8 w-8 text-foreground hover:bg-accent"
      >
        <Minus className="size-4" aria-hidden="true" />
      </Button>
      <div className="h-px bg-border" />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onReset}
        aria-label={`${ACTIVE_CITY.city} merkezine dön`}
        title={`${ACTIVE_CITY.city} merkezine dön`}
        className="h-8 w-8 text-foreground hover:bg-accent"
      >
        <RotateCcw className="size-4" aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onLocate}
        disabled={isLocating}
        aria-label={isLocating ? "Konum alınıyor" : "Konumumu haritada göster"}
        title={isLocating ? "Konum alınıyor…" : "Konumumu haritada göster"}
        className="h-8 w-8 text-foreground hover:bg-accent disabled:opacity-60"
      >
        {isLocating ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <LocateFixed className="size-4" aria-hidden="true" />
        )}
      </Button>
    </div>
  );
}
