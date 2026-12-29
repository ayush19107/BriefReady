"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, Check, Lock, RotateCcw, Sparkles } from "lucide-react";
import { useBrief } from "@/components/BriefProvider";
import { MAX_REQUEST_CHARS } from "@/lib/constants";
import { SAMPLE_REQUESTS } from "@/lib/samples";

export function PasteScreen() {
  const router = useRouter();
  const { requestText, setRequestText, activeSampleId, selectSample, clearWorkspace } = useBrief();

  const charCount = requestText.length;
  const remaining = MAX_REQUEST_CHARS - charCount;
  const canContinue = requestText.trim().length > 0;
  const isNearLimit = remaining <= 250;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canContinue) return;
    router.push("/review");
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <section className="space-y-3 pt-2 sm:pt-4">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink-secondary">
          <Sparkles className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
          <span>Stage 1 preview — runs on sample data</span>
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-5xl">
          A brief that never guesses silently
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
          Paste one client request to review what is confirmed, unclear, or missing. Unknowns stay
          marked &ldquo;To be confirmed&rdquo; until the client answers.
        </p>
      </section>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-xl border border-border bg-surface p-5 sm:p-7">
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="client-request-input" className="text-sm font-semibold text-ink">
              Client request
            </label>
            <span
              id="char-counter"
              aria-live="polite"
              className={`text-xs font-medium tabular-nums ${
                remaining === 0
                  ? "text-[var(--missing-text)]"
                  : isNearLimit
                    ? "text-[var(--unclear-text)]"
                    : "text-ink-muted"
              }`}
            >
              {charCount.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()} characters
            </span>
          </div>

          <textarea
            id="client-request-input"
            value={requestText}
            onChange={(event) => setRequestText(event.target.value)}
            maxLength={MAX_REQUEST_CHARS}
            rows={7}
            aria-describedby="char-counter privacy-note"
            placeholder="Paste a client email, message, or brief here — or choose one of the three sample requests below."
            className="w-full resize-y rounded-lg border border-border bg-surface-subtle px-4 py-3 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-[var(--focus-ring)] focus:bg-surface sm:text-base"
          />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p id="privacy-note" className="flex items-start gap-2 text-xs leading-relaxed text-ink-muted">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Privacy note: no accounts, no database, and no server storage. In Stage 1, no AI calls
              are made; pasted text stays in this browser only.
            </span>
          </p>

          <div className="flex shrink-0 items-center gap-2">
            {canContinue ? (
              <button
                type="button"
                onClick={clearWorkspace}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-3.5 py-2 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Clear</span>
              </button>
            ) : null}

            <button
              type="submit"
              disabled={!canContinue}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-ink transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>Review request</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </form>

      <section aria-labelledby="sample-requests-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="sample-requests-heading" className="text-sm font-semibold text-ink">
            Try a sample request
          </h2>
          <span className="text-xs text-ink-muted">
            Clearly labeled mock examples covering all 9 decision areas
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {SAMPLE_REQUESTS.map((sample) => {
            const selected = activeSampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => selectSample(sample.id)}
                aria-pressed={selected}
                className={`group flex h-full flex-col rounded-xl border p-4 text-left transition-colors ${
                  selected
                    ? "border-[var(--focus-ring)] bg-surface ring-1 ring-[var(--focus-ring)]"
                    : "border-border bg-surface hover:border-border-strong"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ink-muted">{sample.clientType}</span>
                  {selected ? (
                    <span className="status-confirmed inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>Selected</span>
                    </span>
                  ) : null}
                </div>
                <h3 className="mt-2 text-base font-semibold text-ink">{sample.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{sample.summary}</p>
                <span className="mt-auto pt-4 text-xs font-semibold text-ink group-hover:underline">
                  {selected ? "Loaded in paste box" : "Load sample"}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
