"use client";

import { LocateFixed, Minus, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ACTIVE_CITY } from "@/lib/city-config";

interface MapControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
}

export function MapControls({
  onZoomIn,
  onZoomOut,
  onReset,
}: MapControlsProps) {
  function handleGeolocationPlaceholder() {
    toast.info("Konum desteği yakında.");
  }

  return (
    <div
      role="group"
      aria-label="Harita kontrolleri"
      className="flex flex-col gap-1.5 rounded-lg border border-border bg-card p-1.5 shadow-sm"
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
        onClick={handleGeolocationPlaceholder}
        aria-label="Konumum (yakında)"
        title="Konumum (yakında)"
        className="h-8 w-8 text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <LocateFixed className="size-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
