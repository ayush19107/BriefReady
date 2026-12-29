"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { useBrief } from "./BriefProvider";

export function StartOverControl() {
  const router = useRouter();
  const { hasWork, clearWorkspace } = useBrief();
  const [confirming, setConfirming] = useState(false);

  if (!hasWork) return null;

  function handleConfirm() {
    clearWorkspace();
    setConfirming(false);
    router.push("/");
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label="Start over"
        className="brut-btn-plain min-h-9 px-3 py-1.5 text-sm"
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Start over</span>
      </button>

      {confirming ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="start-over-title"
          aria-describedby="start-over-desc"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#12131a]/65 p-4"
        >
          <div className="w-full max-w-md border-2 border-[#12131a] bg-paper p-6 text-ink shadow-[10px_10px_0_#12131a]">
            <h2 id="start-over-title" className="font-display text-2xl font-bold leading-tight">
              Start over?
            </h2>
            <p id="start-over-desc" className="mt-2 text-base text-soft">
              This clears your saved request, review items, brief edits, checklist changes, and
              questions from this browser.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleConfirm}
                className="brut-btn"
              >
                Yes, start over
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="brut-btn-plain"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
