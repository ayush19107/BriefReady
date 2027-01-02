import { AREA_META } from "./areas";
import { HEDGE_TERMS, VAGUE_TERMS } from "./rules";
import { DECISION_AREAS, type BriefItem, type DecisionArea } from "./types";

const STYLE_TERMS = new Set(["modern", "simple", "clean", "nice", "professional", "basic"]);
const TIMING_TERMS = new Set(["quickly", "soon", "asap", "urgent"]);

const MONTHS =
  "january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec";
const DAYS = "monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun";

const SIMPLE_DATE_REGEX = new RegExp(
  [
    `\\b\\d{4}-\\d{2}-\\d{2}\\b`,
    `\\b\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?\\b`,
    `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTHS})(?:\\s+\\d{4})?\\b`,
    `\\b(?:${MONTHS})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,\\s*\\d{4})?\\b`,
    `\\b(?:end|start|beginning|middle)\\s+of\\s+(?:${MONTHS})\\b`,
    `\\b(?:by|next|this)\\s+(?:${DAYS}|week|month)\\b`,
    `\\bin\\s+(?:${MONTHS})\\b`,
  ].join("|"),
  "gi",
);

function mapTermToArea(term: string): DecisionArea {
  const lower = term.toLowerCase();
  if (STYLE_TERMS.has(lower)) return "style";
  if (TIMING_TERMS.has(lower)) return "deadline";
  return "pages_and_features";
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findAllTerms(
  sourceText: string,
  terms: readonly string[],
  kind: "vague" | "hedge",
): Array<{ area: DecisionArea; term: string; match: string; start: number; end: number; kind: "vague" | "hedge" }> {
  const hits: Array<{
    area: DecisionArea;
    term: string;
    match: string;
    start: number;
    end: number;
    kind: "vague" | "hedge";
  }> = [];

  for (const term of terms) {
    const regex = new RegExp(`\\b${escapeRegex(term)}\\b`, "gi");
    let m: RegExpExecArray | null;
    while ((m = regex.exec(sourceText)) !== null) {
      hits.push({
        area: mapTermToArea(term),
        term,
        match: m[0],
        start: m.index,
        end: m.index + m[0].length,
        kind,
      });
    }
  }

  return hits;
}

/**
 * Pure code-only fallback analyzer used when the AI service fails or hits limits.
 * Guarantees:
 * - ZERO AI calls.
 * - NEVER marks any item Confirmed.
 * - Flags vague words, hedge words, and simple dates as Unclear (with exact start/end quotes).
 * - Fills every remaining decision area with an unjudged item (rendered as "Open question",
 *   not "Missing") carrying the area's fixed question.
 */
export function runBasicMode(sourceText: string): BriefItem[] {
  const text = sourceText ?? "";
  const items: BriefItem[] = [];
  const seenSpans = new Set<string>();

  const termHits = [
    ...findAllTerms(text, VAGUE_TERMS, "vague"),
    ...findAllTerms(text, HEDGE_TERMS, "hedge"),
  ].sort((a, b) => a.start - b.start);

  for (const hit of termHits) {
    const spanKey = `${hit.start}:${hit.end}`;
    if (seenSpans.has(spanKey)) continue;
    seenSpans.add(spanKey);

    const meta = AREA_META[hit.area];
    items.push({
      id: `basic-${hit.kind}-${hit.start}-${hit.end}`,
      area: hit.area,
      detail:
        hit.kind === "vague"
          ? `Vague term "${hit.match}" — please clarify.`
          : `Uncertain wording "${hit.match}" — please confirm.`,
      label: "Unclear",
      quote: hit.match,
      start: hit.start,
      end: hit.end,
      source: "request",
      question: meta.missingQuestion,
      options: meta.missingOptions.slice(0, 3),
    });
  }

  // Detect simple dates and always mark them Unclear ("to be checked").
  const dateRegex = new RegExp(SIMPLE_DATE_REGEX.source, "gi");
  let dateMatch: RegExpExecArray | null;
  while ((dateMatch = dateRegex.exec(text)) !== null) {
    const start = dateMatch.index;
    const end = start + dateMatch[0].length;
    const spanKey = `${start}:${end}`;
    if (seenSpans.has(spanKey)) continue;
    seenSpans.add(spanKey);

    const meta = AREA_META.deadline;
    items.push({
      id: `basic-date-${start}-${end}`,
      area: "deadline",
      detail: `Date mentioned ("${dateMatch[0]}") — to be checked and confirmed.`,
      label: "Unclear",
      quote: dateMatch[0],
      start,
      end,
      source: "request",
      question: meta.missingQuestion,
      options: meta.missingOptions.slice(0, 3),
    });
  }

  // Ensure every decision area has at least one item carrying its fixed question.
  const ordered: BriefItem[] = [];
  for (const area of DECISION_AREAS) {
    const areaItems = items.filter((item) => item.area === area);
    if (areaItems.length === 0) {
      const meta = AREA_META[area];
      ordered.push({
        id: `basic-open-${area}`,
        area,
        detail: "To be confirmed",
        // Stored as Missing internally so brief/checklist rules keep it "To be confirmed",
        // and displayed in the UI as "Open question" (never "Missing").
        label: "Missing",
        quote: "",
        start: -1,
        end: -1,
        source: "request",
        question: meta.missingQuestion,
        options: meta.missingOptions.slice(0, 3),
      });
    } else {
      ordered.push(...areaItems);
    }
  }

  return ordered;
}
