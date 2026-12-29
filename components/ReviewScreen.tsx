"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleSlash2,
  MessageSquareOff,
} from "lucide-react";
import { useBrief } from "@/components/BriefProvider";
import { EmptyState } from "@/components/EmptyState";
import { SampleNotice } from "@/components/SampleNotice";
import { StatusChip } from "@/components/StatusChip";
import { countByLabel, groupItemsByArea } from "@/lib/areas";
import { buildTextSegments } from "@/lib/segments";
import type { ItemLabel } from "@/lib/types";

type FilterMode = "All" | ItemLabel;

export function ReviewScreen() {
  const {
    hydrated,
    requestText,
    items,
    analysisMeta,
    isAnalyzing,
    analyzeRequest,
    loadSavedSampleResult,
  } = useBrief();
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterMode>("All");

  const groups = useMemo(() => groupItemsByArea(items), [items]);
  const counts = useMemo(() => countByLabel(items), [items]);
  const segments = useMemo(
    () => buildTextSegments(requestText, items),
    [requestText, items],
  );

  if (!hydrated) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-sm text-ink-muted">
        Loading review...
      </div>
    );
  }

  if (analysisMeta.status === "not_project_request") {
    return (
      <section
        aria-labelledby="not-project-heading"
        className="mx-auto max-w-2xl rounded-xl border border-border bg-surface p-6 sm:p-10"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface-subtle text-ink-secondary">
          <MessageSquareOff className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 id="not-project-heading" className="mt-4 text-2xl font-semibold tracking-tight text-ink">
          This does not look like a project request
        </h1>
        <p className="mt-2 text-base leading-relaxed text-ink-secondary">
          {analysisMeta.nonProjectReason ||
            "No brief was generated because the message did not describe a project to scope."}
        </p>

        <blockquote className="mt-5 rounded-lg border border-border bg-surface-subtle px-4 py-3 text-sm leading-relaxed text-ink-secondary">
          {requestText}
        </blockquote>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-ink transition-colors hover:bg-primary-hover"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Paste</span>
          </Link>
        </div>
      </section>
    );
  }

  if (analysisMeta.status === "error") {
    return (
      <section
        aria-labelledby="review-error-heading"
        className="mx-auto max-w-2xl rounded-xl border border-border bg-surface p-6 sm:p-10"
      >
        <div className="status-missing flex h-11 w-11 items-center justify-center rounded-lg border">
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 id="review-error-heading" className="mt-4 text-2xl font-semibold tracking-tight text-ink">
          Analysis did not finish
        </h1>
        <p className="mt-2 text-base leading-relaxed text-ink-secondary">
          {analysisMeta.errorMessage}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {analysisMeta.errorCode === "RATE_LIMIT" || analysisMeta.errorCode === "AI_FAILURE" ? (
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => void analyzeRequest()}
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-ink hover:bg-primary-hover disabled:opacity-60"
            >
              <span>{isAnalyzing ? "Retrying..." : "Retry analysis"}</span>
            </button>
          ) : null}
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-subtle"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Edit request</span>
          </Link>
        </div>
      </section>
    );
  }

  if (analysisMeta.status !== "ready" || items.length === 0) {
    return (
      <EmptyState
        title="Nothing to review yet"
        description="Paste a client request on the first screen to analyze it, or load one of the saved sample requests to explore Review."
        onSelectSample={loadSavedSampleResult}
      />
    );
  }

  function focusItem(itemId: string) {
    setSelectedItemId(itemId);
    setFilter("All");
    const target = document.getElementById(`item-${itemId}`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function focusQuote(itemId: string) {
    setSelectedItemId(itemId);
    const target = document.getElementById(`quote-${itemId}`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  const visibleGroups = groups
    .map((group) => ({
      ...group,
      items: filter === "All" ? group.items : group.items.filter((item) => item.label === filter),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Review extracted items
          </h1>
          <p className="text-sm text-ink-secondary">
            Every Confirmed or Unclear item links back to an exact quote in the request.
          </p>
        </div>

        <Link
          href="/brief"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-ink transition-colors hover:bg-primary-hover"
        >
          <span>Open Brief</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <SampleNotice meta={analysisMeta} />

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left: original request with linked quote highlights */}
        <section
          aria-labelledby="original-request-heading"
          className="rounded-xl border border-border bg-surface p-5 sm:p-6 lg:sticky lg:top-24 lg:col-span-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 id="original-request-heading" className="text-sm font-semibold text-ink">
                Original request
              </h2>
              <p className="text-xs text-ink-muted">
                {analysisMeta.source === "sample" ? "Saved sample text" : "Submitted text"}
              </p>
            </div>
            <Link href="/" className="text-xs font-medium text-ink-secondary underline hover:text-ink">
              Edit request
            </Link>
          </div>

          <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-ink sm:text-[15px]">
            {segments.map((segment) => {
              if (!segment.itemId || !segment.label) {
                return <span key={segment.key}>{segment.text}</span>;
              }
              const isSelected = selectedItemId === segment.itemId;
              const markClass =
                segment.label === "Confirmed" ? "quote-mark-confirmed" : "quote-mark-unclear";
              return (
                <button
                  key={segment.key}
                  id={`quote-${segment.itemId}`}
                  type="button"
                  onClick={() => focusItem(segment.itemId!)}
                  aria-label={`Jump to ${segment.label} item: ${segment.text}`}
                  className={`quote-mark ${markClass} ${isSelected ? "quote-mark-active" : ""} inline cursor-pointer text-left text-inherit`}
                >
                  {segment.text}
                </button>
              );
            })}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border pt-4 text-xs text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--confirmed-text)]" aria-hidden="true" />
              <span>Confirmed quote</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-[var(--unclear-text)]" aria-hidden="true" />
              <span>Unclear wording</span>
            </span>
          </div>
        </section>

        {/* Right: decision area groups with label chips */}
        <section aria-labelledby="decision-areas-heading" className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="decision-areas-heading" className="text-sm font-semibold text-ink">
              Decision areas (9 checked)
            </h2>

            <div role="group" aria-label="Filter items by status" className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={filter === "All"}
                onClick={() => setFilter("All")}
                className={`min-h-9 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  filter === "All"
                    ? "border-primary bg-primary text-primary-ink"
                    : "border-border bg-surface text-ink-secondary hover:text-ink"
                }`}
              >
                All ({items.length})
              </button>
              <button
                type="button"
                aria-pressed={filter === "Confirmed"}
                onClick={() => setFilter("Confirmed")}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  filter === "Confirmed"
                    ? "status-confirmed ring-1 ring-[var(--confirmed-text)]"
                    : "border-border bg-surface text-ink-secondary hover:text-ink"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Confirmed ({counts.Confirmed})</span>
              </button>
              <button
                type="button"
                aria-pressed={filter === "Unclear"}
                onClick={() => setFilter("Unclear")}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  filter === "Unclear"
                    ? "status-unclear ring-1 ring-[var(--unclear-text)]"
                    : "border-border bg-surface text-ink-secondary hover:text-ink"
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unclear ({counts.Unclear})</span>
              </button>
              <button
                type="button"
                aria-pressed={filter === "Missing"}
                onClick={() => setFilter("Missing")}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  filter === "Missing"
                    ? "status-missing ring-1 ring-[var(--missing-text)]"
                    : "border-border bg-surface text-ink-secondary hover:text-ink"
                }`}
              >
                <CircleSlash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Missing ({counts.Missing})</span>
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {visibleGroups.map((group) => (
              <div
                key={group.meta.area}
                className="rounded-xl border border-border bg-surface p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-ink">{group.meta.title}</h3>
                  <span className="text-xs text-ink-muted">Priority {group.meta.priority}</span>
                </div>

                <ul className="mt-3 space-y-3">
                  {group.items.map((item) => {
                    const isSelected = selectedItemId === item.id;
                    return (
                      <li
                        key={item.id}
                        id={`item-${item.id}`}
                        className={`rounded-lg border p-3.5 transition-colors ${
                          isSelected
                            ? "border-[var(--focus-ring)] bg-surface-subtle ring-1 ring-[var(--focus-ring)]"
                            : "border-border bg-surface-subtle/60"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <StatusChip label={item.label} />
                          {item.quote ? (
                            <button
                              type="button"
                              onClick={() => focusQuote(item.id)}
                              className="text-xs font-medium text-ink-secondary underline hover:text-ink"
                            >
                              Highlight quote
                            </button>
                          ) : (
                            <span className="text-xs text-ink-muted">No quote in request</span>
                          )}
                        </div>

                        <p className="mt-2.5 text-sm font-medium text-ink">
                          {item.label === "Confirmed"
                            ? item.detail
                            : `To be confirmed — ${item.detail}`}
                        </p>

                        {item.quote ? (
                          <blockquote className="mt-2 border-l-2 border-border-strong pl-3 text-xs leading-relaxed text-ink-secondary">
                            &ldquo;{item.quote}&rdquo;
                          </blockquote>
                        ) : null}

                        {item.question ? (
                          <p className="mt-2.5 text-xs text-ink-secondary">
                            <span className="font-semibold text-ink">Question:</span> {item.question}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
