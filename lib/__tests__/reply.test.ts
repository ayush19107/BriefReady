import { describe, expect, it } from "vitest";
import { getSortedQuestions } from "@/lib/areas";
import { formatQuestionsText } from "@/lib/brief";
import {
  applyConflictResolution,
  applyLetterAnswers,
  applyReplyProposals,
  approveNewAddition,
  parseLetterAnswers,
} from "@/lib/reply";
import type { BriefItem } from "@/lib/types";

function makeBaseItems(): BriefItem[] {
  return [
    {
      id: "purpose-1",
      area: "purpose",
      detail: "Sell bakery goods online",
      label: "Confirmed",
      quote: "sell bakery goods online",
      start: 0,
      end: 24,
      source: "request",
      question: "",
      options: [],
    },
    {
      id: "pages-open",
      area: "pages_and_features",
      detail: "To be confirmed",
      label: "Missing",
      quote: "",
      start: -1,
      end: -1,
      source: "request",
      question: "Which pages do you need?",
      options: ["3 pages", "5 pages", "Full catalog"],
    },
    {
      id: "deadline-open",
      area: "deadline",
      detail: "Wants it quickly",
      label: "Unclear",
      quote: "quickly",
      start: 26,
      end: 33,
      source: "request",
      question: "What date do you need it live?",
      options: ["20 January", "End of February", "Soon"],
    },
  ];
}

describe("Stage 4 tap-to-pick and reply loop", () => {
  it("formats question options with explicit A, B, C choices", () => {
    const items = makeBaseItems();
    const formatted = formatQuestionsText(items);
    expect(formatted).toContain("A) 3 pages");
    expect(formatted).toContain("B) 5 pages");
    expect(formatted).toContain("C) Full catalog");
  });

  it("parses shorthand letter answers like 2B and Q1: A in code and returns remaining text", () => {
    const items = makeBaseItems();
    const ordered = getSortedQuestions(items);

    const parsed = parseLetterAnswers("2B, also add online payments.", ordered);
    expect(parsed.answers).toHaveLength(1);
    expect(parsed.answers[0]?.letter).toBe("B");
    expect(parsed.answers[0]?.chosenOption).toBe("End of February");
    expect(parsed.answers[0]?.label).toBe("Confirmed");
    expect(parsed.remainingText).toBe("also add online payments");

    const applied = applyLetterAnswers(items, parsed.answers);
    const deadline = applied.updatedItems.find((i) => i.id === "deadline-open");
    expect(deadline?.label).toBe("Confirmed");
    expect(deadline?.source).toBe("reply");
    expect(deadline?.detail).toBe("End of February");
  });

  it("keeps vague tap-to-pick choices as Unclear (e.g. option 'Soon')", () => {
    const items = makeBaseItems();
    const ordered = getSortedQuestions(items);
    // Question 2 is deadline; option C is "Soon" (vague term!)
    const parsed = parseLetterAnswers("2C", ordered);
    expect(parsed.answers).toHaveLength(1);
    expect(parsed.answers[0]?.chosenOption).toBe("Soon");
    expect(parsed.answers[0]?.label).toBe("Unclear");
  });

  it("handles required reply: '5 pages. Need it by 20 January. Also add online payments.'", () => {
    const items = makeBaseItems();
    const replyText = "5 pages. Need it by 20 January. Also add online payments.";

    const result = applyReplyProposals(items, replyText, [
      {
        kind: "answers_open",
        area: "pages_and_features",
        targetItemId: "pages-open",
        detail: "5 pages",
        quote: "5 pages",
        ambiguous: false,
        question: "",
        options: [],
      },
      {
        kind: "answers_open",
        area: "deadline",
        targetItemId: "deadline-open",
        detail: "Live by 20 January",
        quote: "Need it by 20 January",
        ambiguous: false,
        question: "",
        options: [],
      },
      {
        kind: "new_addition",
        area: "pages_and_features",
        targetItemId: "",
        detail: "Online payments",
        quote: "add online payments",
        ambiguous: false,
        question: "",
        options: [],
      },
    ]);

    expect(result.discardedCount).toBe(0);

    // Pages and deadline update with verified reply quotes
    const pages = result.updatedItems.find((i) => i.id === "pages-open");
    const deadline = result.updatedItems.find((i) => i.id === "deadline-open");
    expect(pages?.label).toBe("Confirmed");
    expect(pages?.source).toBe("reply");
    expect(replyText.slice(pages!.start, pages!.end)).toBe("5 pages");

    expect(deadline?.label).toBe("Confirmed");
    expect(deadline?.source).toBe("reply");
    expect(replyText.slice(deadline!.start, deadline!.end)).toBe("Need it by 20 January");

    // Online payments does NOT enter items until approved!
    expect(result.updatedItems.some((i) => i.detail.includes("Online payments"))).toBe(false);
    expect(result.additions).toHaveLength(1);
    expect(result.additions[0]?.quote).toBe("add online payments");

    // After user approves, it enters items
    const afterApprove = approveNewAddition(result.updatedItems, result.additions[0]!);
    expect(afterApprove.some((i) => i.detail === "Online payments" && i.source === "reply")).toBe(
      true,
    );
  });

  it("keeps answered open item Unclear when reply contains a vague term or hedge", () => {
    const items = makeBaseItems();
    const replyText = "Maybe around 5 pages if possible.";

    const result = applyReplyProposals(items, replyText, [
      {
        kind: "answers_open",
        area: "pages_and_features",
        targetItemId: "pages-open",
        detail: "Around 5 pages",
        quote: "5 pages",
        // AI wrongly claims ambiguous: false — code hedge rule MUST override to Unclear!
        ambiguous: false,
        question: "",
        options: [],
      },
    ]);

    const pages = result.updatedItems.find((i) => i.id === "pages-open");
    expect(pages?.label).toBe("Unclear");
    expect(pages?.source).toBe("reply");
  });

  it("creates a side-by-side conflict instead of overwriting a Confirmed item", () => {
    const items = makeBaseItems();
    const replyText = "Actually focus on catering bookings only.";

    const result = applyReplyProposals(items, replyText, [
      {
        kind: "changes_confirmed",
        area: "purpose",
        targetItemId: "purpose-1",
        detail: "Focus on catering bookings only",
        quote: "focus on catering bookings only",
        ambiguous: false,
        question: "",
        options: [],
      },
    ]);

    // Original item must NOT be overwritten yet
    expect(result.updatedItems.find((i) => i.id === "purpose-1")?.detail).toBe(
      "Sell bakery goods online",
    );
    expect(result.conflicts).toHaveLength(1);
    const conflict = result.conflicts[0]!;
    expect(conflict.oldItem.quote).toBe("sell bakery goods online");
    expect(conflict.newQuote).toBe("focus on catering bookings only");

    // Keep old leaves item unchanged
    const kept = applyConflictResolution(result.updatedItems, conflict, "keep_old");
    expect(kept.find((i) => i.id === "purpose-1")?.detail).toBe("Sell bakery goods online");

    // Use new updates item with reply quote
    const replaced = applyConflictResolution(result.updatedItems, conflict, "use_new");
    expect(replaced.find((i) => i.id === "purpose-1")?.detail).toBe(
      "Focus on catering bookings only",
    );
    expect(replaced.find((i) => i.id === "purpose-1")?.source).toBe("reply");
  });

  it("discards invented quotes from reply AI responses", () => {
    const items = makeBaseItems();
    const replyText = "5 pages.";

    const result = applyReplyProposals(items, replyText, [
      {
        kind: "answers_open",
        area: "constraints",
        targetItemId: "",
        detail: "Budget is $10,000",
        quote: "budget is $10,000",
        ambiguous: false,
        question: "",
        options: [],
      },
    ]);

    expect(result.discardedCount).toBe(1);
    expect(result.discardedQuotes).toEqual(["budget is $10,000"]);
    expect(result.additions).toHaveLength(0);
    expect(result.conflicts).toHaveLength(0);
  });
});
