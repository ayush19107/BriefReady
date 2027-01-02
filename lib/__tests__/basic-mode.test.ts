import { describe, expect, it } from "vitest";
import { runBasicMode } from "@/lib/basic-mode";
import { buildBriefRows, formatBriefMarkdown, formatBriefText } from "@/lib/brief";
import { DECISION_AREAS } from "@/lib/types";

describe("Basic mode fallback (zero AI)", () => {
  it("never marks anything Confirmed even for concrete briefs", () => {
    const input =
      "Build a 5-page portfolio in Next.js by 10 March. I will send all copy and photos. Budget $3,000. Live on Vercel.";
    const items = runBasicMode(input);

    expect(items.some((item) => item.label === "Confirmed")).toBe(false);
    // All 9 decision areas are covered with fixed questions.
    const areas = new Set(items.map((item) => item.area));
    for (const area of DECISION_AREAS) {
      expect(areas.has(area), `missing area ${area}`).toBe(true);
    }
    expect(items.every((item) => item.question.trim().length > 0)).toBe(true);
  });

  it("flags vague and hedge terms with exact quote indices", () => {
    const input = "Build a modern simple website quickly, maybe with a few pages if possible.";
    const items = runBasicMode(input);

    const flagged = items.filter((item) => item.label === "Unclear");
    const quotes = flagged.map((item) => item.quote.toLowerCase());

    expect(quotes).toContain("modern");
    expect(quotes).toContain("simple");
    expect(quotes).toContain("quickly");
    expect(quotes).toContain("maybe");
    expect(quotes).toContain("few");
    expect(quotes).toContain("if possible");

    for (const item of flagged) {
      expect(input.slice(item.start, item.end)).toBe(item.quote);
    }
  });

  it("detects simple dates and marks them Unclear (to be checked)", () => {
    const input = "Launch by 10 March, or maybe 2027-04-15, or end of June.";
    const items = runBasicMode(input);

    const dateItems = items.filter((item) => item.area === "deadline" && item.label === "Unclear");
    const quotes = dateItems.map((item) => item.quote.toLowerCase());

    expect(quotes.some((q) => q.includes("10 march"))).toBe(true);
    expect(quotes.some((q) => q.includes("2027-04-15"))).toBe(true);
    expect(quotes.some((q) => q.includes("end of june"))).toBe(true);
    expect(dateItems.every((item) => item.label === "Unclear")).toBe(true);
  });

  it("formats unjudged areas as Open question (not Missing) in basic mode exports", () => {
    const items = runBasicMode("Need a modern site quickly.");
    const rows = buildBriefRows(items);

    const text = formatBriefText(rows, "Client Request", { isBasicMode: true });
    expect(text).toContain("Basic mode: no AI analysis");
    expect(text).toContain("Open question");
    expect(text).not.toContain("[Missing]");

    const md = formatBriefMarkdown(rows, "Client Request", { isBasicMode: true });
    expect(md).toContain("Basic mode: no AI analysis");
    expect(md).toContain("Open question");
    expect(md).not.toContain("`Missing`");
  });
});
