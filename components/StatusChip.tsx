import { AlertTriangle, CheckCircle2, CircleSlash2, HelpCircle, PencilLine } from "lucide-react";
import { EDITED_BY_YOU_LABEL } from "@/lib/constants";
import type { ItemLabel } from "@/lib/types";

interface StatusChipProps {
  label: ItemLabel;
  basicMode?: boolean;
  className?: string;
}

export function StatusChip({ label, basicMode = false, className = "" }: StatusChipProps) {
  if (label === "Confirmed" && !basicMode) {
    return (
      <span
        key={label}
        className={`brut-tag brut-tag-pop ${className}`}
        style={{ ["--c" as string]: "var(--yes)" }}
      >
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Confirmed</span>
      </span>
    );
  }

  if (label === "Unclear") {
    return (
      <span
        key={label}
        className={`brut-tag brut-tag-pop ${className}`}
        style={{ ["--c" as string]: "var(--hm)" }}
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Unclear</span>
      </span>
    );
  }

  if (basicMode) {
    return (
      <span
        key="open-question"
        className={`brut-tag brut-tag-pop ${className}`}
        style={{ ["--c" as string]: "var(--line)" }}
      >
        <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Open question</span>
      </span>
    );
  }

  return (
    <span
      key={label}
      className={`brut-tag brut-tag-pop ${className}`}
      style={{ ["--c" as string]: "var(--no)" }}
    >
      <CircleSlash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Missing</span>
    </span>
  );
}

export function EditedByYouChip() {
  return (
    <span className="brut-tag-edited">
      <PencilLine className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{EDITED_BY_YOU_LABEL}</span>
    </span>
  );
}
