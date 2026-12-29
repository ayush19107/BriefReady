import { describe, expect, it } from "vitest";
import { AREA_META, countByLabel, getSortedQuestions, groupItemsByArea, splitQuestions } from "@/lib/areas";
import { SAMPLE_REQUESTS } from "@/lib/samples";
import { DECISION_AREAS } from "@/lib/types";

describe("areas helpers", () => {
  it("groups items across all 9 canonical decision areas", () => {
    const sample = SAMPLE_REQUESTS[0]!;
    const groups = groupItemsByArea(sample.items);
    expect(groups.map((g) => g.meta.area)).toEqual([...DECISION_AREAS]);
  });

  it("counts item labels accurately", () => {
    const sample = SAMPLE_REQUESTS[0]!;
    const counts = countByLabel(sample.items);
    expect(counts.Confirmed + counts.Unclear + counts.Missing).toBe(sample.items.length);
    expect(counts.Missing).toBe(3);
  });

  it("orders open questions by priority tier 1 -> 4", () => {
    const sample = SAMPLE_REQUESTS[0]!;
    const sorted = getSortedQuestions(sample.items);
    expect(sorted.every((item) => item.label !== "Confirmed")).toBe(true);

    for (let i = 1; i < sorted.length; i += 1) {
      const prevPriority = AREA_META[sorted[i - 1]!.area].priority;
      const currPriority = AREA_META[sorted[i]!.area].priority;
      expect(currPriority).toBeGreaterThanOrEqual(prevPriority);
    }
  });

  it("splits top 5 questions with remaining behind Show more", () => {
    const sample = SAMPLE_REQUESTS[0]!;
    const sorted = getSortedQuestions(sample.items);
    const { top, rest } = splitQuestions(sorted);
    expect(top.length).toBeLessThanOrEqual(5);
    expect(top.length + rest.length).toBe(sorted.length);
    expect(rest.length).toBeGreaterThan(0);
  });
});
