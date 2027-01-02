import { AREA_META } from "./areas";
import { findQuoteInSource } from "./matcher";
import { evaluateClaimRules } from "./rules";
import type { RawAnalysisResponse } from "./schemas";
import { DECISION_AREAS, type BriefItem, type DecisionArea } from "./types";

export interface VerifiedAnalysis {
  isProjectRequest: boolean;
  nonProjectReason: string;
  items: BriefItem[];
  discardedCount: number;
  discardedQuotes: string[];
}

function createMissingItem(area: DecisionArea): BriefItem {
  const meta = AREA_META[area];
  return {
    id: `missing-${area}`,
    area,
    detail: "To be confirmed",
    label: "Missing",
    quote: "",
    start: -1,
    end: -1,
    source: "request",
    question: meta.missingQuestion,
    options: meta.missingOptions,
  };
}

const RESTRICTIVE_TERM_REGEX = /\b(only|no code|never|not|without|cannot|can't|don't|do not|won't)\b/i;

/**
 * General cross-claim check: if a single area has 2+ surviving claims where
 * at least one contains a restrictive/exclusion marker ("only", "no code",
 * "never", "not", etc.) and another makes a separate claim in the same area,
 * mark the area's items Unclear so contradictions are never silently Confirmed.
 */
function hasRestrictiveAreaConflict(areaItems: BriefItem[]): boolean {
  if (areaItems.length < 2) return false;
  const hasRestrictive = areaItems.some((item) => RESTRICTIVE_TERM_REGEX.test(item.quote));
  if (!hasRestrictive) return false;

  // Compare distinct non-identical spans.
  const distinctQuotes = new Set(areaItems.map((item) => `${item.start}:${item.end}`));
  return distinctQuotes.size >= 2;
}

/**
 * Applies BriefReady's deterministic verification and label logic to a
 * validated AI response. Code decides every label — never the AI.
 *
 * Order:
 * 1. Non-project request -> empty items, no brief.
 * 2. Quote not found in source -> discard claim.
 * 3. Quote has vague term OR sentence clause has hedge OR AI marked ambiguous -> Unclear.
 * 4. Otherwise -> Confirmed.
 * 5. Cross-claim restrictive conflict within the same area -> Unclear.
 * 6. Area has no surviving item -> create Missing item with fixed question.
 */
export function verifyAnalysis(
  sourceText: string,
  raw: RawAnalysisResponse,
): VerifiedAnalysis {
  if (!raw.isProjectRequest) {
    return {
      isProjectRequest: false,
      nonProjectReason:
        raw.nonProjectReason.trim() || "This text does not appear to be a project request.",
      items: [],
      discardedCount: 0,
      discardedQuotes: [],
    };
  }

  const surviving: BriefItem[] = [];
  const discardedQuotes: string[] = [];
  const seenKeys = new Set<string>();

  for (const claim of raw.claims) {
    const match = findQuoteInSource(sourceText, claim.quote);
    if (!match) {
      discardedQuotes.push(claim.quote);
      continue;
    }

    const dedupeKey = `${claim.area}:${match.start}:${match.end}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const rules = evaluateClaimRules(sourceText, match.start, match.end, match.matchedText);
    const label = rules.isUnclear || claim.ambiguous ? "Unclear" : "Confirmed";
    const meta = AREA_META[claim.area];

    const question =
      label === "Unclear"
        ? claim.question.trim() || meta.missingQuestion
        : "";
    const options =
      label === "Unclear"
        ? claim.options.length > 0
          ? claim.options.slice(0, 3)
          : meta.missingOptions.slice(0, 3)
        : [];

    surviving.push({
      id: `${claim.area}-${match.start}-${match.end}`,
      area: claim.area,
      detail: claim.detail.trim(),
      label,
      quote: match.matchedText,
      start: match.start,
      end: match.end,
      source: "request",
      question,
      options,
    });
  }

  const items: BriefItem[] = [];
  for (const area of DECISION_AREAS) {
    const areaItems = surviving.filter((item) => item.area === area);
    if (areaItems.length === 0) {
      items.push(createMissingItem(area));
      continue;
    }

    if (hasRestrictiveAreaConflict(areaItems)) {
      const meta = AREA_META[area];
      for (const item of areaItems) {
        items.push({
          ...item,
          label: "Unclear",
          question: item.question || meta.missingQuestion,
          options: item.options.length > 0 ? item.options : meta.missingOptions.slice(0, 3),
        });
      }
    } else {
      items.push(...areaItems);
    }
  }

  return {
    isProjectRequest: true,
    nonProjectReason: "",
    items,
    discardedCount: discardedQuotes.length,
    discardedQuotes,
  };
}
