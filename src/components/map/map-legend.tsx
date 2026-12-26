import { TERRITORY_OWNERSHIP_TOKENS } from "@/lib/design-tokens";

const LEGEND_ITEMS = [
  {
    key: "mine",
    label: "Sen",
    color: TERRITORY_OWNERSHIP_TOKENS.mine.hex,
    fill: TERRITORY_OWNERSHIP_TOKENS.mine.fillRgba,
    pattern: "solid",
  },
  {
    key: "team",
    label: "Takım",
    color: TERRITORY_OWNERSHIP_TOKENS.team.hex,
    fill: TERRITORY_OWNERSHIP_TOKENS.team.fillRgba,
    pattern: "dashed",
  },
  {
    key: "rival",
    label: "Rakip",
    color: TERRITORY_OWNERSHIP_TOKENS.rival.hex,
    fill: TERRITORY_OWNERSHIP_TOKENS.rival.fillRgba,
    pattern: "dotted",
  },
  {
    key: "neutral",
    label: "Sahipsiz",
    color: TERRITORY_OWNERSHIP_TOKENS.neutral.hex,
    fill: TERRITORY_OWNERSHIP_TOKENS.neutral.fillRgba,
    pattern: "double",
  },
] as const;

export function MapLegend() {
  return (
    <aside
      aria-label="Bölge renkleri: sen, takım, rakip ve sahipsiz"
      className="max-w-[calc(100vw-5.5rem)] rounded-md border border-border bg-card/95 px-2.5 py-1.5 md:max-w-md"
    >
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {LEGEND_ITEMS.map((item) => (
          <li key={item.key} className="inline-flex items-center gap-1.5">
            <span
              className="h-3.5 w-5 shrink-0 rounded-[2px] border-2"
              style={{ backgroundColor: item.fill, borderColor: item.color, borderStyle: item.pattern }}
              aria-hidden="true"
            />
            <span className="font-medium text-foreground">{item.label}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
