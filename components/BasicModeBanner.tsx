"use client";

import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";

interface BasicModeBannerProps {
  isRetrying: boolean;
  onRetryWithAI: () => void;
  onBlue?: boolean;
}

export function BasicModeBanner({
  isRetrying,
  onRetryWithAI,
  onBlue = false,
}: BasicModeBannerProps) {
  return (
    <div
      role="status"
      className={`flex flex-col gap-3 border-2 p-4 sm:flex-row sm:items-center sm:justify-between ${
        onBlue
          ? "border-[#12131a] bg-[#ffc233] text-[#12131a]"
          : "border-[#12131a] bg-[#ffc233] text-[#12131a] shadow-[4px_4px_0_#12131a]"
      }`}
    >
      <div className="flex items-start gap-2.5 text-sm">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-bold">Basic mode: no AI analysis</p>
          <p className="text-xs leading-relaxed">
            Code-only checks are active. Nothing is marked Confirmed; dates are shown as Unclear to
            check, and other areas are Open questions.
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={isRetrying}
        onClick={onRetryWithAI}
        className="inline-flex shrink-0 items-center justify-center gap-1.5 border-2 border-[#12131a] bg-white px-3.5 py-2 text-xs font-semibold text-[#12131a] transition-colors hover:bg-[#d8ff4a] disabled:opacity-60"
      >
        {isRetrying ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            <span>Retrying...</span>
          </>
        ) : (
          <>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry with AI</span>
          </>
        )}
      </button>
    </div>
  );
}
