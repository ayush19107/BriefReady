"use client";

import { Undo2 } from "lucide-react";
import { StatusChip } from "@/components/StatusChip";
import { AREA_META } from "@/lib/areas";
import type { ConflictChange, HistoryEntry, NewAddition } from "@/lib/types";

interface ReplyReviewPanelsProps {
  conflicts: ConflictChange[];
  additions: NewAddition[];
  history: HistoryEntry[];
  onResolveConflict: (id: string, decision: "keep_old" | "use_new") => void;
  onResolveAddition: (id: string, decision: "approve" | "leave_out") => void;
  onUndo: (entryId: string) => void;
}

export function ReplyReviewPanels({
  conflicts,
  additions,
  history,
  onResolveConflict,
  onResolveAddition,
  onUndo,
}: ReplyReviewPanelsProps) {
  if (conflicts.length === 0 && additions.length === 0 && history.length === 0) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Side-by-side conflicts */}
      {conflicts.length > 0 ? (
        <div className="space-y-3">
          <h2 className="font-display text-[24px] font-bold text-ink">
            Confirmed items changed ({conflicts.length})
          </h2>
          {conflicts.map((conflict) => (
            <div
              key={conflict.id}
              className="border-2 border-ink bg-surface-alt p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">
                  {AREA_META[conflict.area].title}
                </span>
                <StatusChip label={conflict.newLabel} />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="border border-line bg-paper p-3">
                  <small className="block text-xs font-semibold uppercase tracking-wide text-soft">
                    Original quote
                  </small>
                  <p className="mt-1 text-sm text-ink">&ldquo;{conflict.oldItem.quote}&rdquo;</p>
                  <p className="mt-1 text-xs text-soft">{conflict.oldItem.detail}</p>
                </div>

                <div className="border-2 border-[#12131a] bg-[#ffc233]/25 p-3">
                  <small className="block text-xs font-semibold uppercase tracking-wide text-ink">
                    New reply quote
                  </small>
                  <p className="mt-1 text-sm font-semibold text-ink">&ldquo;{conflict.newQuote}&rdquo;</p>
                  <p className="mt-1 text-xs text-soft">{conflict.newDetail}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onResolveConflict(conflict.id, "use_new")}
                  className="brut-btn px-4 py-1.5 text-sm"
                >
                  Use new
                </button>
                <button
                  type="button"
                  onClick={() => onResolveConflict(conflict.id, "keep_old")}
                  className="brut-btn-plain px-4 py-1.5 text-sm"
                >
                  Keep old
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* New additions awaiting approval (matches reference dashed .new box) */}
      {additions.length > 0 ? (
        <div className="space-y-3">
          <h2 className="font-display text-[24px] font-bold text-ink">
            New additions awaiting approval ({additions.length})
          </h2>
          {additions.map((addition) => (
            <div
              key={addition.id}
              className="flex flex-col gap-3 border-2 border-dashed border-ink p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="brut-tag" style={{ ["--c" as string]: "var(--hm)" }}>
                    New addition
                  </span>
                  <span className="text-sm font-semibold text-ink">
                    {AREA_META[addition.area].title}
                  </span>
                </div>
                <p className="text-base font-semibold text-ink">{addition.detail}</p>
                <p className="text-xs text-soft">
                  Client wrote &ldquo;{addition.quote}&rdquo;
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onResolveAddition(addition.id, "approve")}
                  className="brut-btn px-4 py-1.5 text-sm"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => onResolveAddition(addition.id, "leave_out")}
                  className="brut-btn-plain px-4 py-1.5 text-sm"
                >
                  Leave out
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Change history with Undo */}
      {history.length > 0 ? (
        <div className="space-y-2 border-t border-line pt-5">
          <h2 className="font-display text-[22px] font-bold text-ink">Change history</h2>
          <ul className="divide-y divide-line border-t border-b border-line">
            {history.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
              >
                <span className="text-ink">{entry.summary}</span>
                <button
                  type="button"
                  onClick={() => onUndo(entry.id)}
                  className="inline-flex items-center gap-1 border border-line px-2.5 py-1 text-xs font-semibold text-ink hover:border-ink"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Undo</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
