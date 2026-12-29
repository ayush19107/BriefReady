import { getSettledAreasProgress } from "@/lib/areas";
import type { BriefItem } from "@/lib/types";

interface ProgressMeterProps {
  items: BriefItem[];
}

export function ProgressMeter({ items }: ProgressMeterProps) {
  const { settled, total, areaStatuses } = getSettledAreasProgress(items);

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-[26px] font-bold leading-tight text-ink sm:text-[30px]">
          {settled} of {total} decision areas settled
        </h2>
      </div>

      <div
        className="meter mt-3 mb-2"
        role="progressbar"
        aria-valuenow={settled}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label={`${settled} of ${total} decision areas settled`}
      >
        {areaStatuses.map((entry) => (
          <i
            key={entry.area}
            title={`${entry.title}: ${entry.isSettled ? "Settled" : entry.status}`}
            style={{
              backgroundColor: entry.isSettled
                ? "var(--yes)"
                : entry.status === "Unclear"
                  ? "var(--hm)"
                  : undefined,
            }}
          />
        ))}
      </div>

      <p className="text-xs text-soft">
        An area is settled when it has a Confirmed quote and no Unclear items.
      </p>
    </div>
  );
}
