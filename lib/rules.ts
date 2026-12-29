export const VAGUE_TERMS = [
  "modern",
  "simple",
  "clean",
  "nice",
  "professional",
  "basic",
  "quickly",
  "soon",
  "asap",
  "urgent",
  "some",
  "few",
] as const;

export const HEDGE_TERMS = [
  "if possible",
  "maybe",
  "might",
  "possibly",
] as const;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findMatchingTerms(text: string, terms: readonly string[]): string[] {
  const normalized = text.replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ");
  const matched: string[] = [];

  for (const term of terms) {
    const pattern = new RegExp(`\\b${escapeRegex(term)}\\b`, "i");
    if (pattern.test(normalized)) {
      matched.push(term);
    }
  }

  return matched;
}

function isSentenceBoundary(text: string, index: number): boolean {
  const ch = text[index];
  if (ch === "!" || ch === "?" || ch === ";" || ch === "\n") return true;
  if (ch === ".") {
    const prev = text[index - 1] ?? "";
    const next = text[index + 1] ?? "";
    // Avoid splitting decimals like "2.5" or version strings like "v2.0".
    if (/\d/.test(prev) && /\d/.test(next)) return false;
    return true;
  }
  return false;
}

/**
 * Extracts the sentence clause containing [start, end], split on
 * `.`, `!`, `?`, `;`, and newlines so comma-separated hedges (like
 * "Simple app, maybe with login.") stay inside the same check window.
 */
export function getSentenceClause(source: string, start: number, end: number): string {
  let left = Math.max(0, Math.min(start, source.length));
  while (left > 0 && !isSentenceBoundary(source, left - 1)) {
    left -= 1;
  }

  let right = Math.max(left, Math.min(end, source.length));
  while (right < source.length && !isSentenceBoundary(source, right)) {
    right += 1;
  }

  return source.slice(left, right).trim();
}

export interface ClaimRuleResult {
  matchedVagueTerms: string[];
  matchedHedges: string[];
  clause: string;
  isUnclear: boolean;
}

export function evaluateClaimRules(
  source: string,
  start: number,
  end: number,
  matchedText: string,
): ClaimRuleResult {
  const matchedVagueTerms = findMatchingTerms(matchedText, VAGUE_TERMS);
  const clause = getSentenceClause(source, start, end);
  const matchedHedges = findMatchingTerms(clause, HEDGE_TERMS);

  return {
    matchedVagueTerms,
    matchedHedges,
    clause,
    isUnclear: matchedVagueTerms.length > 0 || matchedHedges.length > 0,
  };
}
