import { ShieldCheck, Info } from "lucide-react";
import type { AnalysisMeta } from "@/lib/types";

interface SampleNoticeProps {
  meta: AnalysisMeta;
}

export function SampleNotice({ meta }: SampleNoticeProps) {
  if (meta.source === "sample") {
    return (
      <div
        role="note"
        className="flex items-start gap-3 rounded-lg border border-border bg-surface-subtle px-4 py-3 text-sm text-ink-secondary"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
        <p>
          <span className="font-semibold text-ink">
            Sample{meta.sampleTitle ? ` — ${meta.sampleTitle}` : ""}.
          </span>{" "}
          Showing a saved sample result because no live API key is configured on this server.
        </p>
      </div>
    );
  }

  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-lg border border-border bg-surface-subtle px-4 py-3 text-sm text-ink-secondary"
    >
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--confirmed-text)]" aria-hidden="true" />
      <p>
        <span className="font-semibold text-ink">Quotes verified in code.</span>{" "}
        Every Confirmed or Unclear item was matched back to your original text, and labels were
        assigned by deterministic rules — not the AI.
        {meta.discardedCount > 0
          ? ` ${meta.discardedCount} unverified claim${meta.discardedCount === 1 ? " was" : "s were"} discarded.`
          : ""}
      </p>
    </div>
  );
}
