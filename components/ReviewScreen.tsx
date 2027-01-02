"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, CheckCircle2, CircleSlash2, HelpCircle, MessageSquareOff } from "lucide-react";
import { BasicModeBanner } from "@/components/BasicModeBanner";
import { useBrief } from "@/components/BriefProvider";
import { EmptyState } from "@/components/EmptyState";
import { ProgressMeter } from "@/components/ProgressMeter";
import { SampleNotice } from "@/components/SampleNotice";
import { SplitSkeleton } from "@/components/Skeleton";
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
    continueInBasicMode,
    retryWithAI,
    replyError,
    loadSavedSampleResult,
  } = useBrief();

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [openItemId, setOpenItemId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterMode>("All");
  const [swept, setSwept] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSwept(true), 80);
    return () => window.clearTimeout(timer);
  }, [requestText]);

  const groups = useMemo(() => groupItemsByArea(items), [items]);
  const counts = useMemo(() => countByLabel(items), [items]);
  const segments = useMemo(() => buildTextSegments(requestText, items), [requestText, items]);

  if (!hydrated || isAnalyzing) {
    return <SplitSkeleton label="Loading review..." />;
  }

  if (analysisMeta.status === "not_project_request") {
    return (
      <div className="split-grid">
        <section className="flex flex-col gap-6 bg-[#2b35e8] px-5 py-10 text-white sm:px-10 sm:py-12">
          <div className="flex h-12 w-12 items-center justify-center border-2 border-[#12131a] bg-[#ff8a78] text-[#12131a]">
            <MessageSquareOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-[clamp(32px,4.2vw,52px)] font-extrabold leading-[1.05]">
            This does not look like a project request.
          </h1>
          <div className="slip text-[clamp(18px,2vw,24px)] leading-relaxed">{requestText}</div>
          <div>
            <Link href="/" className="brut-btn">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Paste</span>
            </Link>
          </div>
        </section>

        <section className="flex flex-col justify-center gap-3 bg-paper px-5 py-10 sm:px-10 sm:py-12">
          <h2 className="font-display text-[30px] font-bold text-ink">No brief generated</h2>
          <p className="text-base text-soft">
            {analysisMeta.nonProjectReason ||
              "BriefReady skipped creating a brief because this message did not describe a project to scope."}
          </p>
        </section>
      </div>
    );
  }

  if (analysisMeta.status === "error") {
    return (
      <div className="split-grid">
        <section className="flex flex-col gap-6 bg-[#2b35e8] px-5 py-10 text-white sm:px-10 sm:py-12">
          <h1 className="font-display text-[clamp(32px,4.2vw,52px)] font-extrabold leading-[1.05]">
            Analysis did not finish.
          </h1>
          <div className="slip text-base leading-relaxed">{requestText}</div>
          <div className="flex flex-wrap gap-3">
            {analysisMeta.errorCode === "RATE_LIMIT" || analysisMeta.errorCode === "AI_FAILURE" ? (
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => void analyzeRequest()}
                className="brut-btn"
              >
                {isAnalyzing ? "Retrying..." : "Retry analysis"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => continueInBasicMode()}
              className="border-2 border-[#12131a] bg-[#ffc233] px-4 py-2 text-sm font-semibold text-[#12131a] shadow-[4px_4px_0_#12131a] hover:bg-[#d8ff4a]"
            >
              Continue in basic mode
            </button>
            <Link href="/" className="brut-btn-on-blue">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Edit request</span>
            </Link>
          </div>
        </section>
        <section className="flex flex-col justify-center gap-3 bg-paper px-5 py-10 sm:px-10 sm:py-12">
          <h2 className="font-display text-[30px] font-bold text-ink">What happened</h2>
          <p className="text-base text-soft">{analysisMeta.errorMessage}</p>
        </section>
      </div>
    );
  }

  if (analysisMeta.status !== "ready" || items.length === 0) {
    return (
      <EmptyState
        title="Nothing to review yet."
        description="Paste a client request on the first screen to analyze it, or load one of the saved sample requests."
        onSelectSample={loadSavedSampleResult}
      />
    );
  }

  function getScrollBehavior(): ScrollBehavior {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return "auto";
    }
    return "smooth";
  }

  function focusItem(itemId: string) {
    setSelectedItemId(itemId);
    setOpenItemId(itemId);
    setFilter("All");
    window.setTimeout(() => {
      const target = document.getElementById(`item-btn-${itemId}`);
      if (target) {
        target.scrollIntoView({ behavior: getScrollBehavior(), block: "center" });
        target.focus({ preventScroll: true });
      }
    }, 30);
  }

  function focusQuote(itemId: string, hasQuote: boolean) {
    setSelectedItemId(itemId);
    if (!hasQuote) return;
    const target = document.getElementById(`quote-${itemId}`);
    if (target) {
      target.scrollIntoView({ behavior: getScrollBehavior(), block: "center" });
    }
  }

  const visibleGroups = groups
    .map((group) => ({
      ...group,
      items: filter === "All" ? group.items : group.items.filter((item) => item.label === filter),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="split-grid">
      {/* Left cobalt blue panel: highlighted original request slip */}
      <section className={`flex flex-col gap-6 bg-[#2b35e8] px-5 py-8 text-white sm:px-10 sm:py-12 ${swept ? "checked" : ""}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-display text-[22px] font-extrabold">Original request</div>
          <Link href="/" className="text-sm font-semibold text-white underline underline-offset-4">
            Edit request
          </Link>
        </div>

        <h1 className="font-display text-[clamp(30px,4vw,48px)] font-extrabold leading-[1.05] tracking-[-0.02em]">
          Every label links back to a quote.
        </h1>

        <div className="slip whitespace-pre-wrap text-[clamp(18px,1.9vw,24px)] leading-[1.85]">
          {segments.map((segment) => {
            if (!segment.itemId || !segment.label) {
              return <span key={segment.key}>{segment.text}</span>;
            }
            const isSelected = selectedItemId === segment.itemId;
            const color = segment.label === "Confirmed" ? "var(--yes)" : "var(--hm)";
            return (
              <button
                key={segment.key}
                id={`quote-${segment.itemId}`}
                type="button"
                onClick={() => focusItem(segment.itemId!)}
                style={{ ["--c" as string]: color }}
                aria-label={`Jump to ${segment.label} item: ${segment.text}`}
                className={`hl ${isSelected ? "hl-active" : ""}`}
              >
                {segment.text}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
          <span className="brut-tag" style={{ ["--c" as string]: "var(--yes)" }}>
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Confirmed</span>
          </span>
          <span className="brut-tag" style={{ ["--c" as string]: "var(--hm)" }}>
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Unclear</span>
          </span>
        </div>

        <div>
          <Link href="/brief" className="brut-btn">
            Open Brief
          </Link>
        </div>

        {analysisMeta.source === "basic" ? (
          <div className="space-y-2">
            <BasicModeBanner
              isRetrying={isAnalyzing}
              onRetryWithAI={() => void retryWithAI()}
              onBlue
            />
            {replyError ? (
              <p role="alert" className="text-xs font-semibold text-[#d8ff4a]">
                {replyError}
              </p>
            ) : null}
          </div>
        ) : (
          <SampleNotice meta={analysisMeta} onBlue />
        )}
      </section>

      {/* Right paper panel: decision area rows */}
      <section className="bg-paper px-5 py-8 sm:px-10 sm:py-12">
        <div className="stagger-in">
          <ProgressMeter items={items} />

          <div role="group" aria-label="Filter items by status" className="mt-4 mb-5 flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={filter === "All"}
              onClick={() => setFilter("All")}
              className={`border-2 px-3 py-1 text-sm font-semibold ${
                filter === "All"
                  ? "border-[#12131a] bg-[#12131a] text-white dark:border-[#f2f2f7] dark:bg-[#f2f2f7] dark:text-[#12131a]"
                  : "border-line bg-transparent text-ink hover:border-ink"
              }`}
            >
              All ({items.length})
            </button>
            {analysisMeta.source !== "basic" ? (
              <button
                type="button"
                aria-pressed={filter === "Confirmed"}
                onClick={() => setFilter("Confirmed")}
                className={`inline-flex items-center gap-1.5 border-2 px-3 py-1 text-sm font-semibold ${
                  filter === "Confirmed"
                    ? "border-[#12131a] bg-[#d8ff4a] text-[#12131a]"
                    : "border-line bg-transparent text-ink hover:border-ink"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Confirmed ({counts.Confirmed})</span>
              </button>
            ) : null}
            <button
              type="button"
              aria-pressed={filter === "Unclear"}
              onClick={() => setFilter("Unclear")}
              className={`inline-flex items-center gap-1.5 border-2 px-3 py-1 text-sm font-semibold ${
                filter === "Unclear"
                  ? "border-[#12131a] bg-[#ffc233] text-[#12131a]"
                  : "border-line bg-transparent text-ink hover:border-ink"
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unclear ({counts.Unclear})</span>
            </button>
            <button
              type="button"
              aria-pressed={filter === "Missing"}
              onClick={() => setFilter("Missing")}
              className={`inline-flex items-center gap-1.5 border-2 px-3 py-1 text-sm font-semibold ${
                filter === "Missing"
                  ? analysisMeta.source === "basic"
                    ? "border-[#12131a] bg-line text-[#12131a]"
                    : "border-[#12131a] bg-[#ff8a78] text-[#12131a]"
                  : "border-line bg-transparent text-ink hover:border-ink"
              }`}
            >
              {analysisMeta.source === "basic" ? (
                <>
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open question ({counts.Missing})</span>
                </>
              ) : (
                <>
                  <CircleSlash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Missing ({counts.Missing})</span>
                </>
              )}
            </button>
          </div>

          <div>
            {visibleGroups.length === 0 ? (
              <div className="border-2 border-dashed border-line p-5 text-sm text-soft">
                <p>No {filter} items in this request.</p>
                <button
                  type="button"
                  onClick={() => setFilter("All")}
                  className="mt-2 font-semibold text-ink underline underline-offset-4"
                >
                  Show all items
                </button>
              </div>
            ) : null}
            {visibleGroups.flatMap((group) =>
              group.items.map((item, idx) => {
                const isOpen = openItemId === item.id;
                const isSelected = selectedItemId === item.id;
                return (
                  <div
                    key={item.id}
                    id={`item-${item.id}`}
                    style={{ ["--i" as string]: idx }}
                    className={`brut-row ${isSelected ? "bg-surface-alt px-3 -mx-3" : ""}`}
                  >
                    <button
                      id={`item-btn-${item.id}`}
                      type="button"
                      onFocus={() => focusQuote(item.id, Boolean(item.quote))}
                      onClick={() => {
                        setOpenItemId(isOpen ? null : item.id);
                        focusQuote(item.id, Boolean(item.quote));
                      }}
                      aria-expanded={isOpen}
                      className="brut-row-head"
                    >
                      <span>
                        <small className="block text-sm text-soft">
                          {group.meta.title} · Priority {group.meta.priority}
                        </small>
                        <b className="block text-[18px] font-semibold text-ink">
                          {item.label === "Confirmed" ? item.detail : "To be confirmed"}
                        </b>
                        <small className="block text-sm text-soft">
                          {item.quote ? `Client wrote “${item.quote}”` : "Not mentioned"}
                        </small>
                      </span>
                      <StatusChip
                        label={item.label}
                        basicMode={analysisMeta.source === "basic"}
                      />
                    </button>

                    {isOpen ? (
                      <div className="pb-4 text-sm text-soft">
                        {item.label === "Confirmed" ? (
                          <p>Backed by the client&rsquo;s own words.</p>
                        ) : (
                          <>
                            <p className="mb-1 text-ink">{item.detail}</p>
                            <p>
                              <strong className="text-ink">Ask:</strong> {item.question}
                            </p>
                            {item.options.length > 0 ? (
                              <div className="mt-2 flex flex-wrap gap-2">
                                {item.options.map((opt) => (
                                  <span
                                    key={opt}
                                    className="border border-line px-2.5 py-1 text-xs text-ink"
                                  >
                                    {opt}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </>
                        )}
                        {item.quote ? (
                          <button
                            type="button"
                            onClick={() => focusQuote(item.id, true)}
                            className="mt-3 text-xs font-semibold text-ink underline underline-offset-4"
                          >
                            Highlight quote in request
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              }),
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
