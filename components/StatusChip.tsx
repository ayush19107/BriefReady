import { AlertTriangle, CheckCircle2, CircleSlash2, PencilLine } from "lucide-react";
import { EDITED_BY_YOU_LABEL } from "@/lib/constants";
import type { ItemLabel } from "@/lib/types";

interface StatusChipProps {
  label: ItemLabel;
  className?: string;
}

export function StatusChip({ label, className = "" }: StatusChipProps) {
  if (label === "Confirmed") {
    return (
      <span
        className={`status-confirmed inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${className}`}
      >
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Confirmed</span>
      </span>
    );
  }

  if (label === "Unclear") {
    return (
      <span
        className={`status-unclear inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${className}`}
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Unclear</span>
      </span>
    );
  }

  return (
    <span
      className={`status-missing inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${className}`}
    >
      <CircleSlash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Missing</span>
    </span>
  );
}

export function EditedByYouChip() {
  return (
    <span className="status-edited inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap">
      <PencilLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{EDITED_BY_YOU_LABEL}</span>
    </span>
  );
}
