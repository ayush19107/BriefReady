import { ShieldCheck, Info } from "lucide-react";
import type { AnalysisMeta } from "@/lib/types";

interface SampleNoticeProps {
  meta: AnalysisMeta;
  onBlue?: boolean;
}

export function SampleNotice({ meta, onBlue = false }: SampleNoticeProps) {
  const wrapperClass = onBlue
    ? "chat-box flex items-start gap-2.5 text-sm"
    : "flex items-start gap-2.5 border-2 border-ink bg-surface-alt px-4 py-3 text-sm text-ink";

  if (meta.source === "sample") {
    return (
      <div role="note" className={wrapperClass}>
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          <strong>Sample{meta.sampleTitle ? ` — ${meta.sampleTitle}` : ""}.</strong>{" "}
          Saved sample result shown because no live API key is configured.
        </p>
      </div>
    );
  }

  return (
    <div role="note" className={wrapperClass}>
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>
        <strong>Quotes verified in code.</strong>{" "}
        Every Confirmed or Unclear item matched your source text; labels came from deterministic rules.
        {meta.discardedCount > 0
          ? ` ${meta.discardedCount} unverified claim${meta.discardedCount === 1 ? " was" : "s were"} discarded.`
          : ""}
      </p>
    </div>
  );
}
