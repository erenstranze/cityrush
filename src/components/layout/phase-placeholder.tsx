import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface PhasePlaceholderProps {
  section: string;
  title: string;
  description: string;
  targetPhase: string;
  children?: ReactNode;
}

export function PhasePlaceholder({
  section,
  title,
  description,
  targetPhase,
  children,
}: PhasePlaceholderProps) {
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="space-y-1">
          <p className="font-mono text-xs uppercase tracking-widest text-territory-mine">
            CityRush // {section}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        </div>
        <Badge variant="outline" className="font-mono text-xs">
          {targetPhase}
        </Badge>
      </header>

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="text-base font-medium">
            {title} — Phase 2 Auth Guard Aktif
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>{description}</p>
          {children}
        </CardContent>
      </Card>
    </div>
  );
}
