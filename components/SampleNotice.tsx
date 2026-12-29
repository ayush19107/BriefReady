import { Info } from "lucide-react";

interface SampleNoticeProps {
  sampleTitle: string;
}

export function SampleNotice({ sampleTitle }: SampleNoticeProps) {
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-lg border border-border bg-surface-subtle px-4 py-3 text-sm text-ink-secondary"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
      <p>
        <span className="font-semibold text-ink">Sample data — {sampleTitle}.</span>{" "}
        This Stage 1 preview uses typed mock results with no AI calls.
      </p>
    </div>
  );
}
