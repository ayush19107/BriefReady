"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  MessageSquareOff,
  PencilLine,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { BasicModeBanner } from "@/components/BasicModeBanner";
import { useBrief } from "@/components/BriefProvider";
import { CopyButton } from "@/components/CopyButton";
import { EmptyState } from "@/components/EmptyState";
import { ProgressMeter } from "@/components/ProgressMeter";
import { ReplyReviewPanels } from "@/components/ReplyReviewPanels";
import { SampleNotice } from "@/components/SampleNotice";
import { SplitSkeleton } from "@/components/Skeleton";
import { EditedByYouChip, StatusChip } from "@/components/StatusChip";
import { useToast } from "@/components/ToastProvider";
import { AREA_META, getSortedQuestions, splitQuestions } from "@/lib/areas";
import {
  buildBriefRows,
  buildSafeFilename,
  CHOICE_LETTERS,
  formatBriefMarkdown,
  formatBriefText,
  formatQuestionsText,
} from "@/lib/brief";
import { formatChecklistItemsText } from "@/lib/checklist";
import { MAX_REQUEST_CHARS } from "@/lib/constants";
import type { DecisionArea } from "@/lib/types";

export function BriefScreen() {
  const { showToast } = useToast();
  const {
    hydrated,
    items,
    analysisMeta,
    isAnalyzing,
    retryWithAI,
    loadSavedSampleResult,
    edits,
    saveEdit,
    clearEdit,
    checklist,
    addChecklistEntry,
    updateChecklistEntry,
    toggleChecklistEntry,
    removeChecklistEntry,
    questionEdits,
    saveQuestionEdit,
    clearQuestionEdit,
    selectedQuestionIds,
    toggleQuestionSelected,
    setAllQuestionsSelected,
    pendingConflicts,
    pendingAdditions,
    changeHistory,
    isProcessingReply,
    replyNotice,
    replyError,
    processReply,
    resolveConflict,
    resolveAddition,
    undoChange,
    replyDraft,
    setReplyDraft,
    appendToReply,
  } = useBrief();

  const [editingArea, setEditingArea] = useState<DecisionArea | null>(null);
  const [draftValue, setDraftValue] = useState("");

  const [newChecklistText, setNewChecklistText] = useState("");
  const [editingChecklistId, setEditingChecklistId] = useState<string | null>(null);
  const [checklistDraft, setChecklistDraft] = useState("");

  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [questionDraft, setQuestionDraft] = useState("");

  const [showAllQuestions, setShowAllQuestions] = useState(false);
  const [recentlyAddedOption, setRecentlyAddedOption] = useState<string | null>(null);

  const briefTitle =
    analysisMeta.source === "sample" && analysisMeta.sampleTitle
      ? analysisMeta.sampleTitle
      : "Client Request";

  const briefRows = useMemo(() => buildBriefRows(items, edits), [items, edits]);
  const sortedQuestions = useMemo(() => getSortedQuestions(items), [items]);
  const { top: topQuestions, rest: extraQuestions } = useMemo(
    () => splitQuestions(sortedQuestions),
    [sortedQuestions],
  );

  const isSample = analysisMeta.source === "sample";
  const isBasicMode = analysisMeta.source === "basic";
  const briefCopyText = useMemo(
    () => formatBriefText(briefRows, briefTitle, { isSample, isBasicMode }),
    [briefRows, briefTitle, isSample, isBasicMode],
  );
  const checklistCopyText = useMemo(
    () => formatChecklistItemsText(checklist, { isSample }),
    [checklist, isSample],
  );
  const selectedQuestionsCount = useMemo(
    () => sortedQuestions.filter((item) => selectedQuestionIds.has(item.id)).length,
    [sortedQuestions, selectedQuestionIds],
  );
  const questionsCopyText = useMemo(
    () =>
      formatQuestionsText(items, {
        isSample,
        questionEdits,
        selectedIds: selectedQuestionIds,
      }),
    [items, isSample, questionEdits, selectedQuestionIds],
  );

  const confirmedCount = useMemo(
    () => briefRows.filter((row) => row.label === "Confirmed").length,
    [briefRows],
  );

  if (!hydrated) {
    return <SplitSkeleton label="Loading brief..." />;
  }

  if (analysisMeta.status === "not_project_request") {
    return (
      <div className="split-grid">
        <section className="flex flex-col gap-6 bg-[#2b35e8] px-5 py-10 text-white sm:px-10 sm:py-12">
          <div className="flex h-12 w-12 items-center justify-center border-2 border-[#12131a] bg-[#ff8a78] text-[#12131a]">
            <MessageSquareOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-[clamp(32px,4.2vw,52px)] font-extrabold leading-[1.05]">
            No brief generated.
          </h1>
          <div>
            <Link href="/" className="brut-btn">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Paste</span>
            </Link>
          </div>
        </section>
        <section className="flex flex-col justify-center gap-3 bg-paper px-5 py-10 sm:px-10 sm:py-12">
          <h2 className="font-display text-[30px] font-bold text-ink">Not a project request</h2>
          <p className="text-base text-soft">
            {analysisMeta.nonProjectReason ||
              "This message did not describe a project to scope, so no brief was created."}
          </p>
        </section>
      </div>
    );
  }

  if (analysisMeta.status !== "ready" || items.length === 0) {
    return (
      <EmptyState
        title="No brief ready yet."
        description="Analyze a client request on the Paste screen — or load a saved sample — to edit and copy your brief."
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

  function handleAddChecklist(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newChecklistText.trim()) return;
    addChecklistEntry(newChecklistText);
    setNewChecklistText("");
  }

  function beginChecklistEdit(id: string, currentText: string) {
    setEditingChecklistId(id);
    setChecklistDraft(currentText);
  }

  function handleSaveChecklistEdit(id: string) {
    updateChecklistEntry(id, checklistDraft);
    setEditingChecklistId(null);
    setChecklistDraft("");
  }

  function beginQuestionEdit(id: string, currentText: string) {
    setEditingQuestionId(id);
    setQuestionDraft(currentText);
  }

  function handleSaveQuestionEdit(id: string) {
    saveQuestionEdit(id, questionDraft);
    setEditingQuestionId(null);
    setQuestionDraft("");
  }

  function handleDownloadMarkdown() {
    const markdown = formatBriefMarkdown(briefRows, briefTitle, {
      isSample,
      isBasicMode,
      checklist,
      questionsText: questionsCopyText,
    });
    const filename = buildSafeFilename(briefTitle);
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${filename}`, "success");
  }

  function handleOptionClick(key: string, snippet: string) {
    appendToReply(snippet);
    setRecentlyAddedOption(key);
    showToast(`Added ${snippet} to reply box`, "info");
    window.setTimeout(() => {
      setRecentlyAddedOption((current) => (current === key ? null : current));
    }, 1400);
  }

  const allSelected =
    sortedQuestions.length > 0 && selectedQuestionsCount === sortedQuestions.length;

  return (
    <div className="split-grid">
      {/* Left cobalt blue panel: primary Copy Brief + Reply Box */}
      <section className="flex flex-col gap-6 bg-[#2b35e8] px-5 py-8 text-white sm:px-10 sm:py-12">
        <div className="font-display text-[22px] font-extrabold">Your brief</div>

        <h1 className="font-display text-[clamp(32px,4.2vw,52px)] font-extrabold leading-[1.05] tracking-[-0.02em]">
          {confirmedCount} of {briefRows.length} areas confirmed.
        </h1>

        <div className="slip space-y-3">
          <p className="text-base font-semibold text-[#12131a]">
            Only Confirmed items appear as facts. Everything else reads &ldquo;To be confirmed&rdquo;.
          </p>
          <p className="text-sm text-[#5b5e70]">
            Edits stay tagged &ldquo;Edited by you&rdquo; and never become Confirmed by editing.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <CopyButton
              text={briefCopyText}
              label="Copy brief"
              copiedLabel="Brief copied."
              variant="primary"
            />
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center justify-center gap-2 border-2 border-[#12131a] bg-white px-4 py-2.5 text-sm font-semibold text-[#12131a] transition-colors hover:bg-[#f4f4fa]"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Download .md</span>
            </button>
          </div>
        </div>

        {/* Client reply box */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="client-reply-input" className="font-semibold text-white">
              Client reply box
            </label>
            <CopyButton
              text={replyDraft}
              label="Copy reply"
              copiedLabel="Reply copied."
              variant="on-blue"
            />
          </div>
          <div className="chat-box space-y-2">
            <textarea
              id="client-reply-input"
              value={replyDraft}
              onChange={(event) => setReplyDraft(event.target.value)}
              maxLength={MAX_REQUEST_CHARS}
              rows={5}
              disabled={isProcessingReply}
              placeholder="Paste the client's reply here (e.g. “2B. 5 pages. Need it by 20 January. Also add online payments.”)."
              className="w-full resize-y border-0 bg-transparent p-0 text-base leading-relaxed text-white placeholder:text-white/60 focus:outline-none disabled:opacity-60"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/30 pt-2 text-xs text-white/80">
              <span>Codes like 2B are parsed in code first.</span>
              <span className="tabular-nums">
                {replyDraft.length.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()}
              </span>
            </div>
          </div>

          {replyError ? (
            <div
              role="alert"
              className="flex items-start gap-2 border-2 border-[#12131a] bg-[#ff8a78] px-3 py-2 text-sm font-medium text-[#12131a]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{replyError}</span>
            </div>
          ) : null}

          {replyNotice ? (
            <p role="status" className="text-sm font-semibold text-[#d8ff4a]">
              {replyNotice}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isProcessingReply}
              onClick={() => void processReply()}
              className="brut-btn"
            >
              {isProcessingReply ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Checking reply...</span>
                </>
              ) : (
                <span>Apply reply</span>
              )}
            </button>
          </div>
        </div>

        {isBasicMode ? (
          <BasicModeBanner
            isRetrying={isAnalyzing}
            onRetryWithAI={() => void retryWithAI()}
            onBlue
          />
        ) : (
          <SampleNotice meta={analysisMeta} onBlue />
        )}
      </section>

      {/* Right paper panel: Reply updates + Editable brief rows + Checklist + Open questions */}
      <section className="space-y-10 bg-paper px-5 py-8 sm:px-10 sm:py-12">
        <ReplyReviewPanels
          conflicts={pendingConflicts}
          additions={pendingAdditions}
          history={changeHistory}
          onResolveConflict={(id, decision) => {
            resolveConflict(id, decision);
            showToast(decision === "use_new" ? "Updated with new reply quote." : "Kept original confirmed quote.", "info");
          }}
          onResolveAddition={(id, decision) => {
            resolveAddition(id, decision);
            showToast(decision === "approve" ? "New addition approved into brief." : "New addition left out.", decision === "approve" ? "success" : "info");
          }}
          onUndo={(id) => {
            undoChange(id);
            showToast("Previous state restored.", "info");
          }}
        />

        {/* Editable Brief */}
        <div className="stagger-in">
          <ProgressMeter items={items} />
          <h2 className="font-display mt-6 text-[26px] font-bold leading-tight text-ink">
            Editable brief
          </h2>

          <div>
            {briefRows.map((row, index) => {
              const isEditing = editingArea === row.area;
              return (
                <div
                  key={row.area}
                  className="brut-row py-4"
                  style={{ ["--i" as string]: index }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[18px] font-semibold text-ink">{row.title}</h3>
                      <StatusChip label={row.label} basicMode={isBasicMode} />
                      {row.editedByUser ? <EditedByYouChip /> : null}
                    </div>

                    {!isEditing ? (
                      <div className="flex items-center gap-2">
                        {row.editedByUser ? (
                          <button
                            type="button"
                            onClick={() => clearEdit(row.area)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-soft hover:text-ink"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reset</span>
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => beginEdit(row.area, row.displayText)}
                          className="brut-btn-plain px-2.5 py-1 text-xs"
                        >
                          <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                      </div>
                    ) : null}
                  </div>

                  {isEditing ? (
                    <div className="mt-3 space-y-2.5">
                      <label htmlFor={`edit-${row.area}`} className="sr-only">
                        Edit {row.title}
                      </label>
                      <textarea
                        id={`edit-${row.area}`}
                        value={draftValue}
                        onChange={(event) => setDraftValue(event.target.value)}
                        rows={3}
                        placeholder="Add your working note (remains tagged Edited by you)"
                        className="w-full border-2 border-ink bg-paper p-3 text-base text-ink"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(row.area)}
                          className="brut-btn px-4 py-1.5 text-sm"
                        >
                          Save note
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingArea(null)}
                          className="brut-btn-plain px-4 py-1.5 text-sm"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p
                      className={`mt-1.5 text-base leading-relaxed ${
                        row.displayText === "To be confirmed" ? "italic text-soft" : "text-ink"
                      }`}
                    >
                      {row.displayText}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Deliverables Checklist (add, edit, tick, remove) */}
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-[26px] font-bold text-ink">
                Deliverables checklist
              </h2>
              <p className="text-sm text-soft">
                Add, edit, tick, or remove items. User changes stay tagged &ldquo;Edited by you&rdquo;.
              </p>
            </div>
            <CopyButton
              text={checklistCopyText}
              label="Copy checklist"
              copiedLabel="Checklist copied."
            />
          </div>

          <form onSubmit={handleAddChecklist} className="mb-4 flex flex-col gap-2 sm:flex-row">
            <label htmlFor="new-checklist-item" className="sr-only">
              Add checklist item
            </label>
            <input
              id="new-checklist-item"
              type="text"
              value={newChecklistText}
              onChange={(event) => setNewChecklistText(event.target.value)}
              placeholder="Add a deliverable or check item..."
              className="flex-1 border-2 border-ink bg-paper px-3 py-2 text-base text-ink placeholder:text-soft"
            />
            <button
              type="submit"
              disabled={!newChecklistText.trim()}
              className="brut-btn-plain shrink-0 px-4 py-2 text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add item</span>
            </button>
          </form>

          {checklist.length === 0 ? (
            <p className="border-t border-b border-line py-4 text-sm text-soft">
              No checklist items yet. Add one above.
            </p>
          ) : (
            <ul className="divide-y divide-line border-t border-b border-line">
              {checklist.map((entry) => {
                const isEditing = editingChecklistId === entry.id;
                return (
                  <li key={entry.id} className="py-3">
                    {isEditing ? (
                      <div className="space-y-2">
                        <label htmlFor={`edit-check-${entry.id}`} className="sr-only">
                          Edit checklist item
                        </label>
                        <input
                          id={`edit-check-${entry.id}`}
                          type="text"
                          value={checklistDraft}
                          onChange={(event) => setChecklistDraft(event.target.value)}
                          className="w-full border-2 border-ink bg-paper px-3 py-2 text-base text-ink"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveChecklistEdit(entry.id)}
                            className="brut-btn px-3 py-1 text-xs"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingChecklistId(null)}
                            className="brut-btn-plain px-3 py-1 text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                          <input
                            type="checkbox"
                            checked={entry.checked}
                            onChange={() => toggleChecklistEntry(entry.id)}
                            className="mt-1 h-4 w-4 shrink-0 accent-[#2b35e8]"
                          />
                          <span className="min-w-0 space-y-1">
                            <span
                              className={`block text-base leading-relaxed ${
                                entry.checked
                                  ? "line-through text-soft"
                                  : entry.isConfirmed
                                    ? "text-ink"
                                    : "italic text-soft"
                              }`}
                            >
                              {entry.text}
                            </span>
                            {entry.editedByUser ? <EditedByYouChip /> : null}
                          </span>
                        </label>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => beginChecklistEdit(entry.id, entry.text)}
                            aria-label={`Edit checklist item: ${entry.text}`}
                            className="inline-flex h-8 w-8 items-center justify-center border border-transparent text-soft hover:border-line hover:text-ink"
                          >
                            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeChecklistEntry(entry.id)}
                            aria-label={`Remove checklist item: ${entry.text}`}
                            className="inline-flex h-8 w-8 items-center justify-center border border-transparent text-soft hover:border-line hover:text-[#b91c1c]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Open Questions (numbered, priority-ordered, top 5 first, editable, selectable) */}
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-[26px] font-bold text-ink">Open questions</h2>
              <p className="text-sm text-soft">
                {selectedQuestionsCount} of {sortedQuestions.length} selected to copy · ordered by priority
              </p>
            </div>
            <CopyButton
              text={questionsCopyText || "No questions selected."}
              label="Copy questions"
              copiedLabel={
                selectedQuestionsCount > 0 ? "Questions copied." : "Select a question first."
              }
            />
          </div>

          {sortedQuestions.length === 0 ? (
            <p className="text-base text-soft">No open questions remain for this request.</p>
          ) : (
            <div className="space-y-4">
              {/* Live chat bubble preview before copying */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-soft">
                  Client message preview (before copying) | To select a answer from given option, click on the option
                </p>
                {questionsCopyText ? (
                  <div className="chat-bubble" aria-live="polite">
                    {questionsCopyText}
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-line px-4 py-3 text-sm text-soft">
                    Tick at least one question below to preview the message.
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() =>
                    setAllQuestionsSelected(
                      allSelected ? [] : sortedQuestions.map((item) => item.id),
                    )
                  }
                  className="text-ink underline underline-offset-4 hover:opacity-75"
                >
                  {allSelected ? "Deselect all" : "Select all"}
                </button>
              </div>

              <ol className="divide-y divide-line border-t border-b border-line">
                {displayedQuestions.map((item, idx) => {
                  const isEditing = editingQuestionId === item.id;
                  const isSelected = selectedQuestionIds.has(item.id);
                  const editedText = questionEdits[item.id];
                  const displayQuestion = editedText?.trim() ? editedText : item.question;

                  return (
                    <li key={item.id} className="py-4">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          id={`q-select-${item.id}`}
                          checked={isSelected}
                          onChange={() => toggleQuestionSelected(item.id)}
                          aria-label={`Include question ${idx + 1} when copying`}
                          className="mt-1.5 h-4 w-4 shrink-0 accent-[#2b35e8]"
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-ink">{idx + 1}.</span>
                              <span className="text-sm font-semibold text-ink">
                                {AREA_META[item.area].title} · Priority {AREA_META[item.area].priority}
                              </span>
                              <StatusChip label={item.label} basicMode={isBasicMode} />
                              {editedText ? <EditedByYouChip /> : null}
                            </div>

                            {!isEditing ? (
                              <div className="flex items-center gap-2">
                                {editedText ? (
                                  <button
                                    type="button"
                                    onClick={() => clearQuestionEdit(item.id)}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-soft hover:text-ink"
                                  >
                                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                    <span>Reset</span>
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => beginQuestionEdit(item.id, displayQuestion)}
                                  className="inline-flex items-center gap-1 border border-line px-2 py-0.5 text-xs font-semibold text-ink hover:border-ink"
                                >
                                  <PencilLine className="h-3 w-3" aria-hidden="true" />
                                  <span>Edit</span>
                                </button>
                              </div>
                            ) : null}
                          </div>

                          {isEditing ? (
                            <div className="mt-2.5 space-y-2">
                              <label htmlFor={`edit-q-${item.id}`} className="sr-only">
                                Edit question {idx + 1}
                              </label>
                              <textarea
                                id={`edit-q-${item.id}`}
                                value={questionDraft}
                                onChange={(event) => setQuestionDraft(event.target.value)}
                                rows={2}
                                className="w-full border-2 border-ink bg-paper p-2.5 text-base text-ink"
                              />
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleSaveQuestionEdit(item.id)}
                                  className="brut-btn px-3 py-1 text-xs"
                                >
                                  Save question
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingQuestionId(null)}
                                  className="brut-btn-plain px-3 py-1 text-xs"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <p
                                className={`mt-1.5 text-base ${isSelected ? "text-ink" : "text-soft"}`}
                              >
                                {displayQuestion}
                              </p>
                              {item.options.length > 0 ? (
                                <div className="mt-2.5 flex flex-wrap gap-2">
                                  {item.options.slice(0, 3).map((option, optIdx) => {
                                    const letter = CHOICE_LETTERS[optIdx] ?? "A";
                                    const code = `${idx + 1}${letter}`;
                                    const optKey = `${item.id}:${letter}`;
                                    const justAdded = recentlyAddedOption === optKey;
                                    return (
                                      <button
                                        key={optKey}
                                        type="button"
                                        onClick={() => handleOptionClick(optKey, code)}
                                        title="Adds reply code to the reply box — does not change the brief"
                                        className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs font-semibold transition-colors ${
                                          justAdded
                                            ? "border-[#12131a] bg-[#d8ff4a] text-[#12131a]"
                                            : "border-line text-ink hover:border-ink"
                                        }`}
                                      >
                                        <span className="inline-flex h-4 w-4 items-center justify-center bg-surface-alt text-[10px] font-bold text-ink">
                                          {letter}
                                        </span>
                                        {justAdded ? (
                                          <Check className="h-3 w-3" aria-hidden="true" />
                                        ) : null}
                                        <span>{justAdded ? `Added ${code}` : option}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : null}
                            </>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>

              {extraQuestions.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowAllQuestions((prev) => !prev)}
                  aria-expanded={showAllQuestions}
                  className="brut-btn-plain w-full"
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
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
