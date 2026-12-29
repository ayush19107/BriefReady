"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, ChevronDown, ChevronUp, MessageSquareOff, MessageSquarePlus, PencilLine, RotateCcw } from "lucide-react";
import { useBrief } from "@/components/BriefProvider";
import { CopyButton } from "@/components/CopyButton";
import { EmptyState } from "@/components/EmptyState";
import { SampleNotice } from "@/components/SampleNotice";
import { EditedByYouChip, StatusChip } from "@/components/StatusChip";
import { AREA_META, getSortedQuestions, splitQuestions } from "@/lib/areas";
import {
  buildBriefRows,
  buildChecklist,
  formatBriefText,
  formatChecklistText,
  formatQuestionsText,
} from "@/lib/brief";
import { MAX_REQUEST_CHARS } from "@/lib/constants";
import type { DecisionArea } from "@/lib/types";

export function BriefScreen() {
  const {
    hydrated,
    items,
    analysisMeta,
    loadSavedSampleResult,
    edits,
    saveEdit,
    clearEdit,
    checkedIds,
    toggleChecklistItem,
    replyDraft,
    setReplyDraft,
    appendToReply,
  } = useBrief();

  const [editingArea, setEditingArea] = useState<DecisionArea | null>(null);
  const [draftValue, setDraftValue] = useState("");
  const [showAllQuestions, setShowAllQuestions] = useState(false);

  const briefTitle =
    analysisMeta.source === "sample" && analysisMeta.sampleTitle
      ? analysisMeta.sampleTitle
      : "Client Request";

  const briefRows = useMemo(() => buildBriefRows(items, edits), [items, edits]);
  const checklist = useMemo(() => buildChecklist(items), [items]);
  const sortedQuestions = useMemo(() => getSortedQuestions(items), [items]);
  const { top: topQuestions, rest: extraQuestions } = useMemo(
    () => splitQuestions(sortedQuestions),
    [sortedQuestions],
  );

  const isSample = analysisMeta.source === "sample";
  const briefCopyText = useMemo(
    () => formatBriefText(briefRows, briefTitle, { isSample }),
    [briefRows, briefTitle, isSample],
  );
  const checklistCopyText = useMemo(
    () => formatChecklistText(checklist, checkedIds, { isSample }),
    [checklist, checkedIds, isSample],
  );
  const questionsCopyText = useMemo(
    () => formatQuestionsText(items, { isSample }),
    [items, isSample],
  );

  if (!hydrated) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-sm text-ink-muted">
        Loading brief...
      </div>
    );
  }

  if (analysisMeta.status === "not_project_request") {
    return (
      <section
        aria-labelledby="brief-non-project-heading"
        className="mx-auto max-w-2xl rounded-xl border border-border bg-surface p-6 sm:p-10"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface-subtle text-ink-secondary">
          <MessageSquareOff className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 id="brief-non-project-heading" className="mt-4 text-2xl font-semibold tracking-tight text-ink">
          No brief generated
        </h1>
        <p className="mt-2 text-base leading-relaxed text-ink-secondary">
          {analysisMeta.nonProjectReason ||
            "This message did not look like a project request, so BriefReady did not generate a brief."}
        </p>
        <div className="mt-6">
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

  if (analysisMeta.status !== "ready" || items.length === 0) {
    return (
      <EmptyState
        title="No brief ready yet"
        description="Analyze a client request on the Paste screen — or load a saved sample — to inspect the editable brief, checklist, prioritized questions, and reply box."
        onSelectSample={loadSavedSampleResult}
      />
    );
  }

  const displayedQuestions = showAllQuestions
    ? [...topQuestions, ...extraQuestions]
    : topQuestions;

  function beginEdit(area: DecisionArea, currentText: string) {
    setEditingArea(area);
    setDraftValue(currentText === "To be confirmed" ? "" : currentText);
  }

  function handleSaveEdit(area: DecisionArea) {
    saveEdit(area, draftValue);
    setEditingArea(null);
    setDraftValue("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Editable brief
          </h1>
          <p className="text-sm text-ink-secondary">
            Only Confirmed items appear as facts. Your edits stay tagged &ldquo;Edited by you&rdquo;
            and never become Confirmed automatically.
          </p>
        </div>

        <CopyButton
          text={briefCopyText}
          label="Copy Brief"
          copiedLabel="Brief copied"
          variant="primary"
          className="min-h-11 shrink-0"
        />
      </div>

      <SampleNotice meta={analysisMeta} />

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Editable Brief */}
        <section
          aria-labelledby="brief-section-heading"
          className="space-y-4 rounded-xl border border-border bg-surface p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <h2 id="brief-section-heading" className="text-base font-semibold text-ink">
              Project brief
            </h2>
            <span className="text-xs text-ink-muted">9 decision areas</span>
          </div>

          <div className="divide-y divide-border">
            {briefRows.map((row) => {
              const isEditing = editingArea === row.area;
              return (
                <div key={row.area} className="py-4 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-ink">{row.title}</h3>
                      <StatusChip label={row.label} />
                      {row.editedByUser ? <EditedByYouChip /> : null}
                    </div>

                    {!isEditing ? (
                      <div className="flex items-center gap-2">
                        {row.editedByUser ? (
                          <button
                            type="button"
                            onClick={() => clearEdit(row.area)}
                            className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reset</span>
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => beginEdit(row.area, row.displayText)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink"
                        >
                          <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                      </div>
                    ) : null}
                  </div>

                  {isEditing ? (
                    <div className="mt-3 space-y-2">
                      <label htmlFor={`edit-${row.area}`} className="sr-only">
                        Edit {row.title}
                      </label>
                      <textarea
                        id={`edit-${row.area}`}
                        value={draftValue}
                        onChange={(event) => setDraftValue(event.target.value)}
                        rows={3}
                        placeholder="Add your working note (remains tagged Edited by you)"
                        className="w-full rounded-lg border border-border bg-surface-subtle px-3 py-2 text-sm text-ink focus:border-[var(--focus-ring)] focus:bg-surface"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(row.area)}
                          className="inline-flex min-h-9 items-center rounded-md border border-border-strong bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface"
                        >
                          Save note
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingArea(null)}
                          className="inline-flex min-h-9 items-center rounded-md px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p
                      className={`mt-2 text-sm leading-relaxed ${
                        row.displayText === "To be confirmed"
                          ? "italic text-ink-muted"
                          : "text-ink-secondary"
                      }`}
                    >
                      {row.displayText}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Right rail: Checklist + Questions + Reply */}
        <div className="space-y-6 lg:col-span-5">
          {/* Checklist */}
          <section
            aria-labelledby="checklist-heading"
            className="space-y-4 rounded-xl border border-border bg-surface p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <h2 id="checklist-heading" className="text-base font-semibold text-ink">
                Checklist
              </h2>
              <CopyButton text={checklistCopyText} label="Copy checklist" copiedLabel="Copied" />
            </div>

            <ul className="space-y-2.5">
              {checklist.map((entry) => {
                const checked = checkedIds.has(entry.id);
                return (
                  <li key={entry.id}>
                    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-transparent p-1.5 transition-colors hover:bg-surface-subtle">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleChecklistItem(entry.id)}
                        className="mt-1 h-4 w-4 shrink-0 rounded accent-[var(--primary)]"
                      />
                      <span
                        className={`text-sm leading-relaxed ${
                          checked
                            ? "line-through text-ink-muted"
                            : entry.isConfirmed
                              ? "text-ink"
                              : "italic text-ink-muted"
                        }`}
                      >
                        {entry.text}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Open Questions */}
          <section
            aria-labelledby="questions-heading"
            className="space-y-4 rounded-xl border border-border bg-surface p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 id="questions-heading" className="text-base font-semibold text-ink">
                  Open questions
                </h2>
                <p className="text-xs text-ink-muted">
                  Ordered by priority ({sortedQuestions.length} total)
                </p>
              </div>
              <CopyButton text={questionsCopyText} label="Copy questions" copiedLabel="Copied" />
            </div>

            {sortedQuestions.length === 0 ? (
              <p className="text-sm text-ink-secondary">
                No open questions remain for this request.
              </p>
            ) : (
              <>
                <ol className="space-y-3">
                  {displayedQuestions.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg border border-border bg-surface-subtle/60 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink">
                          {AREA_META[item.area].title}
                        </span>
                        <StatusChip label={item.label} />
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                        {item.question}
                      </p>
                      {item.options.length > 0 ? (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {item.options.map((option) => (
                            <button
                              key={option}
                              type="button"
                              onClick={() =>
                                appendToReply(`${AREA_META[item.area].title}: ${option}`)
                              }
                              className="inline-flex min-h-8 items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
                            >
                              <MessageSquarePlus className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{option}</span>
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ol>

                {extraQuestions.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowAllQuestions((prev) => !prev)}
                    aria-expanded={showAllQuestions}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-4 py-2 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
                  >
                    {showAllQuestions ? (
                      <>
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        <span>Show fewer</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        <span>Show more ({extraQuestions.length})</span>
                      </>
                    )}
                  </button>
                ) : null}
              </>
            )}
          </section>

          {/* Reply box */}
          <section
            aria-labelledby="reply-heading"
            className="space-y-3 rounded-xl border border-border bg-surface p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <h2 id="reply-heading" className="text-base font-semibold text-ink">
                Client reply box
              </h2>
              <CopyButton text={replyDraft} label="Copy reply" copiedLabel="Copied" />
            </div>

            <label htmlFor="client-reply-input" className="sr-only">
              Draft or paste client reply
            </label>
            <textarea
              id="client-reply-input"
              value={replyDraft}
              onChange={(event) => setReplyDraft(event.target.value)}
              maxLength={MAX_REQUEST_CHARS}
              rows={5}
              placeholder="Paste the client's reply here, or click an answer option above to draft a message."
              className="w-full resize-y rounded-lg border border-border bg-surface-subtle px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-[var(--focus-ring)] focus:bg-surface"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
              <span>Re-analyzing replies arrives in a later stage.</span>
              <span className="tabular-nums">
                {replyDraft.length.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()}
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
