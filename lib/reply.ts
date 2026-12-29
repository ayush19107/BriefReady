import { AREA_META } from "./areas";
import { findQuoteInSource } from "./matcher";
import { evaluateClaimRules } from "./rules";
import type { RawReplyClaim } from "./schemas";
import type { BriefItem, ConflictChange, NewAddition } from "./types";

const LETTER_INDEX: Record<string, number> = {
  A: 0,
  B: 1,
  C: 2,
};

export interface ParsedLetterAnswer {
  questionNumber: number;
  letter: "A" | "B" | "C";
  rawMatch: string;
  start: number;
  end: number;
  item: BriefItem;
  chosenOption: string;
  label: "Confirmed" | "Unclear";
}

export interface LetterParseResult {
  answers: ParsedLetterAnswer[];
  remainingText: string;
}

const LETTER_ANSWER_REGEX = /(?:^|[\s,;/])(?:q(?:uestion)?\s*)?(\d{1,2})\s*[.):-]?\s*([abc])\b/gi;

/**
 * Deterministically parses client shorthand like "2B", "1A, 3C", or "Q2: B"
 * against the 1-based ordered questions list. Consumed tokens are removed
 * to leave only free-form `remainingText` for the AI route.
 */
export function parseLetterAnswers(
  replyText: string,
  orderedQuestions: BriefItem[],
): LetterParseResult {
  const answers: ParsedLetterAnswer[] = [];
  const consumedRanges: Array<{ start: number; end: number }> = [];
  const seenItemIds = new Set<string>();

  const regex = new RegExp(LETTER_ANSWER_REGEX.source, "gi");
  let match: RegExpExecArray | null;

  while ((match = regex.exec(replyText)) !== null) {
    const full = match[0];
    const numStr = match[1];
    const letterRaw = match[2];
    if (!numStr || !letterRaw) continue;

    const questionNumber = Number.parseInt(numStr, 10);
    const letter = letterRaw.toUpperCase() as "A" | "B" | "C";
    const optionIndex = LETTER_INDEX[letter];
    const targetItem = orderedQuestions[questionNumber - 1];
    if (optionIndex === undefined || !targetItem) continue;

    const chosenOption = targetItem.options.slice(0, 3)[optionIndex];
    if (!chosenOption) continue;

    // Avoid duplicating the same question if referenced twice.
    if (seenItemIds.has(targetItem.id)) continue;
    seenItemIds.add(targetItem.id);

    const tokenOffset = full.search(/(?:q(?:uestion)?\s*)?\d/i);
    const start = match.index + (tokenOffset >= 0 ? tokenOffset : 0);
    const end = match.index + full.length;
    const rawMatch = replyText.slice(start, end).trim();

    // Check rules on the resolved option text AND its reply context.
    const optionRules = evaluateClaimRules(chosenOption, 0, chosenOption.length, chosenOption);
    const label = optionRules.isUnclear ? "Unclear" : "Confirmed";

    answers.push({
      questionNumber,
      letter,
      rawMatch,
      start,
      end,
      item: targetItem,
      chosenOption,
      label,
    });
    consumedRanges.push({ start, end });
  }

  // Strip consumed answer ranges from the reply text.
  let remaining = replyText;
  const sortedRanges = [...consumedRanges].sort((a, b) => b.start - a.start);
  for (const range of sortedRanges) {
    remaining = `${remaining.slice(0, range.start)} ${remaining.slice(range.end)}`;
  }

  remaining = remaining
    .replace(/^[\s,.;:/-]+/, "")
    .replace(/[\s,.;:/-]+$/, "")
    .replace(/\s+/g, " ")
    .trim();

  return { answers, remainingText: remaining };
}

export interface ReplyApplicationResult {
  updatedItems: BriefItem[];
  conflicts: ConflictChange[];
  additions: NewAddition[];
  appliedSummaries: string[];
  discardedCount: number;
  discardedQuotes: string[];
}

/**
 * Applies deterministic code-parsed letter answers immediately to open items.
 * Never silently overwrites a Confirmed item.
 */
export function applyLetterAnswers(
  currentItems: BriefItem[],
  answers: ParsedLetterAnswer[],
): { updatedItems: BriefItem[]; appliedSummaries: string[] } {
  const updatedItems = currentItems.map((item) => ({ ...item }));
  const appliedSummaries: string[] = [];

  for (const answer of answers) {
    const idx = updatedItems.findIndex((item) => item.id === answer.item.id);
    if (idx === -1) continue;
    const existing = updatedItems[idx]!;
    if (existing.label === "Confirmed") continue;

    updatedItems[idx] = {
      ...existing,
      detail: answer.chosenOption,
      label: answer.label,
      quote: answer.rawMatch,
      start: answer.start,
      end: answer.end,
      source: "reply",
      question: answer.label === "Confirmed" ? "" : existing.question,
      options: answer.label === "Confirmed" ? [] : existing.options,
    };

    appliedSummaries.push(
      `Q${answer.questionNumber}${answer.letter} (${AREA_META[existing.area].title}): "${answer.chosenOption}" → ${answer.label}`,
    );
  }

  return { updatedItems, appliedSummaries };
}

/**
 * Verifies every AI reply claim against `replyText` and applies deterministic rules.
 * - Unverified quotes are discarded.
 * - Open item answered -> becomes Confirmed (unless vague/hedge/ambiguous -> Unclear).
 * - Confirmed item changed -> queued in `conflicts` for side-by-side user decision.
 * - New addition -> queued in `additions` until the user clicks Approve.
 */
export function applyReplyProposals(
  currentItems: BriefItem[],
  replyText: string,
  rawClaims: RawReplyClaim[],
): ReplyApplicationResult {
  const updatedItems = currentItems.map((item) => ({ ...item }));
  const conflicts: ConflictChange[] = [];
  const additions: NewAddition[] = [];
  const appliedSummaries: string[] = [];
  const discardedQuotes: string[] = [];

  const seenQuotes = new Set<string>();

  for (let i = 0; i < rawClaims.length; i += 1) {
    const claim = rawClaims[i]!;
    const match = findQuoteInSource(replyText, claim.quote);
    if (!match) {
      discardedQuotes.push(claim.quote);
      continue;
    }

    const dedupeKey = `${claim.area}:${match.start}:${match.end}`;
    if (seenQuotes.has(dedupeKey)) continue;
    seenQuotes.add(dedupeKey);

    const rules = evaluateClaimRules(replyText, match.start, match.end, match.matchedText);
    const computedLabel: "Confirmed" | "Unclear" =
      rules.isUnclear || claim.ambiguous ? "Unclear" : "Confirmed";

    const meta = AREA_META[claim.area];
    const nextQuestion =
      computedLabel === "Unclear"
        ? claim.question.trim() || meta.missingQuestion
        : "";
    const nextOptions =
      computedLabel === "Unclear"
        ? claim.options.length > 0
          ? claim.options.slice(0, 3)
          : meta.missingOptions.slice(0, 3)
        : [];

    // Locate target item by explicit id first, then by area.
    const explicitIndex = claim.targetItemId
      ? updatedItems.findIndex((item) => item.id === claim.targetItemId)
      : -1;
    const areaOpenIndex = updatedItems.findIndex(
      (item) => item.area === claim.area && item.label !== "Confirmed",
    );
    const areaConfirmedIndex = updatedItems.findIndex(
      (item) => item.area === claim.area && item.label === "Confirmed",
    );

    if (claim.kind === "new_addition") {
      additions.push({
        id: `add-${claim.area}-${match.start}-${match.end}`,
        area: claim.area,
        detail: claim.detail.trim(),
        label: computedLabel,
        quote: match.matchedText,
        start: match.start,
        end: match.end,
        question: nextQuestion,
        options: nextOptions,
      });
      continue;
    }

    if (claim.kind === "changes_confirmed") {
      const targetIndex = explicitIndex !== -1 ? explicitIndex : areaConfirmedIndex;
      if (targetIndex !== -1 && updatedItems[targetIndex]!.label === "Confirmed") {
        const oldItem = updatedItems[targetIndex]!;
        conflicts.push({
          id: `conflict-${oldItem.id}-${match.start}-${match.end}`,
          area: oldItem.area,
          targetItemId: oldItem.id,
          oldItem,
          newDetail: claim.detail.trim(),
          newLabel: computedLabel,
          newQuote: match.matchedText,
          newStart: match.start,
          newEnd: match.end,
          newQuestion: nextQuestion,
          newOptions: nextOptions,
        });
        continue;
      }
      // If there's actually no Confirmed item to conflict with, treat as answering open item.
    }

    // answers_open path:
    const openIndex =
      explicitIndex !== -1 && updatedItems[explicitIndex]!.label !== "Confirmed"
        ? explicitIndex
        : areaOpenIndex;

    if (openIndex !== -1) {
      const existing = updatedItems[openIndex]!;
      updatedItems[openIndex] = {
        ...existing,
        detail: claim.detail.trim(),
        label: computedLabel,
        quote: match.matchedText,
        start: match.start,
        end: match.end,
        source: "reply",
        question: nextQuestion,
        options: nextOptions,
      };
      appliedSummaries.push(
        `${meta.title} updated from reply → ${computedLabel} ("${match.matchedText}")`,
      );
    } else if (areaConfirmedIndex !== -1) {
      // Safety net: never silently overwrite an existing Confirmed item!
      const oldItem = updatedItems[areaConfirmedIndex]!;
      conflicts.push({
        id: `conflict-${oldItem.id}-${match.start}-${match.end}`,
        area: oldItem.area,
        targetItemId: oldItem.id,
        oldItem,
        newDetail: claim.detail.trim(),
        newLabel: computedLabel,
        newQuote: match.matchedText,
        newStart: match.start,
        newEnd: match.end,
        newQuestion: nextQuestion,
        newOptions: nextOptions,
      });
    } else {
      // Fallback: treat as a New addition awaiting user approval.
      additions.push({
        id: `add-${claim.area}-${match.start}-${match.end}`,
        area: claim.area,
        detail: claim.detail.trim(),
        label: computedLabel,
        quote: match.matchedText,
        start: match.start,
        end: match.end,
        question: nextQuestion,
        options: nextOptions,
      });
    }
  }

  return {
    updatedItems,
    conflicts,
    additions,
    appliedSummaries,
    discardedCount: discardedQuotes.length,
    discardedQuotes,
  };
}

export function applyConflictResolution(
  items: BriefItem[],
  conflict: ConflictChange,
  decision: "keep_old" | "use_new",
): BriefItem[] {
  if (decision === "keep_old") return items;
  return items.map((item) =>
    item.id === conflict.targetItemId
      ? {
          ...item,
          detail: conflict.newDetail,
          label: conflict.newLabel,
          quote: conflict.newQuote,
          start: conflict.newStart,
          end: conflict.newEnd,
          source: "reply",
          question: conflict.newQuestion,
          options: conflict.newOptions,
        }
      : item,
  );
}

export function approveNewAddition(
  items: BriefItem[],
  addition: NewAddition,
): BriefItem[] {
  const newItem: BriefItem = {
    id: `reply-${addition.id}`,
    area: addition.area,
    detail: addition.detail,
    label: addition.label,
    quote: addition.quote,
    start: addition.start,
    end: addition.end,
    source: "reply",
    question: addition.question,
    options: addition.options,
  };
  return [...items, newItem];
}
