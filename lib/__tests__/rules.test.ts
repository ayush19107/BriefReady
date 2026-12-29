import { describe, expect, it } from "vitest";
import { evaluateClaimRules, getSentenceClause, HEDGE_TERMS, VAGUE_TERMS } from "@/lib/rules";

describe("rules", () => {
  it("flags every defined vague term inside the quote", () => {
    for (const term of VAGUE_TERMS) {
      const source = `We want a ${term} delivery.`;
      const start = source.indexOf(term);
      const end = start + term.length;
      const result = evaluateClaimRules(source, start, end, term);
      expect(result.matchedVagueTerms, `expected vague match for "${term}"`).toContain(term);
      expect(result.isUnclear).toBe(true);
    }
  });

  it("flags every defined hedge term inside the enclosing sentence clause", () => {
    for (const hedge of HEDGE_TERMS) {
      const source = `We want a booking page, ${hedge}.`;
      const quote = "booking page";
      const start = source.indexOf(quote);
      const end = start + quote.length;
      const result = evaluateClaimRules(source, start, end, quote);
      expect(result.matchedHedges, `expected hedge match for "${hedge}"`).toContain(hedge);
      expect(result.isUnclear).toBe(true);
    }
  });

  it("isolates hedges across separate sentences", () => {
    const source = "Maybe add a blog later. Live by 10 March.";
    const quote = "Live by 10 March";
    const start = source.indexOf(quote);
    const end = start + quote.length;

    expect(getSentenceClause(source, start, end)).toBe("Live by 10 March");
    const result = evaluateClaimRules(source, start, end, quote);
    expect(result.matchedHedges).toHaveLength(0);
    expect(result.isUnclear).toBe(false);
  });

  it("does not split decimal numbers when computing sentence clause", () => {
    const source = "Version 2.5 launch by 10 March, maybe with dark mode.";
    const quote = "Version 2.5 launch by 10 March";
    const start = source.indexOf(quote);
    const end = start + quote.length;
    const result = evaluateClaimRules(source, start, end, quote);
    expect(result.matchedHedges).toContain("maybe");
    expect(result.isUnclear).toBe(true);
  });
});
