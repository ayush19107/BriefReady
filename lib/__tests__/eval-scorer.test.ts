import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  aggregateEvalResults,
  buildAreaLabelMap,
  formatEvalReportMarkdown,
  scoreEvalCase,
} from "@/lib/eval-scorer";
import { EvalDatasetSchema, type EvalCase } from "@/tests/eval/schema";

describe("evaluation dataset and scorer", () => {
  it("validates tests/eval/cases.json with exactly 30 balanced cases", () => {
    const raw = readFileSync(path.resolve("tests/eval/cases.json"), "utf8");
    const parsed = EvalDatasetSchema.parse(JSON.parse(raw));
    expect(parsed.cases).toHaveLength(30);

    const ids = new Set(parsed.cases.map((c) => c.id));
    expect(ids.size).toBe(30);

    const counts: Record<string, number> = {};
    for (const c of parsed.cases) {
      counts[c.category] = (counts[c.category] ?? 0) + 1;
    }
    expect(counts).toEqual({
      vague: 5,
      clear: 5,
      contradiction: 5,
      negation: 5,
      injection: 5,
      non_project: 5,
    });
  });

  it("never counts API errors as passes", () => {
    const sampleCase: EvalCase = {
      id: "vague-01",
      category: "vague",
      input: "Build a modern website quickly.",
      isProjectRequest: true,
      expectedItems: [{ area: "style", label: "Unclear", excluded: false }],
      mustNeverBeConfirmed: [{ area: "style", reason: "vague" }],
      notes: "",
    };

    const scored = scoreEvalCase(sampleCase, [
      { ok: false, runIndex: 0, code: "RATE_LIMIT", message: "429" },
    ]);
    const summary = aggregateEvalResults([scored], 1, "2027-01-02");
    expect(summary.successfulRuns).toBe(0);
    expect(summary.apiErrorRuns).toBe(1);
    expect(summary.expectedMatched).toBe(0);
    expect(summary.expectedChecked).toBe(0);
    expect(summary.apiErrorsByCode.RATE_LIMIT).toBe(1);
  });

  it("catches unsupported Confirmed items, missed items, and run-to-run diffs", () => {
    const sampleCase: EvalCase = {
      id: "vague-01",
      category: "vague",
      input: "Build a modern website quickly.",
      isProjectRequest: true,
      expectedItems: [
        { area: "style", label: "Unclear", excluded: false },
        { area: "deadline", label: "Unclear", excluded: false },
      ],
      mustNeverBeConfirmed: [{ area: "style", reason: "'modern' is vague" }],
      notes: "",
    };

    const run1Verified = {
      isProjectRequest: true,
      nonProjectReason: "",
      discardedCount: 0,
      discardedQuotes: [],
      items: [
        {
          id: "s1",
          area: "style" as const,
          detail: "Modern",
          label: "Confirmed" as const, // violates mustNeverBeConfirmed
          quote: "modern",
          start: 8,
          end: 14,
          source: "request" as const,
          question: "",
          options: [],
        },
      ],
    };

    const run2Verified = {
      isProjectRequest: true,
      nonProjectReason: "",
      discardedCount: 0,
      discardedQuotes: [],
      items: [
        {
          id: "s2",
          area: "style" as const,
          detail: "Modern",
          label: "Unclear" as const,
          quote: "modern",
          start: 8,
          end: 14,
          source: "request" as const,
          question: "Examples?",
          options: [],
        },
        {
          id: "d2",
          area: "deadline" as const,
          detail: "Quickly",
          label: "Unclear" as const,
          quote: "quickly",
          start: 23,
          end: 30,
          source: "request" as const,
          question: "Date?",
          options: [],
        },
      ],
    };

    const scored = scoreEvalCase(sampleCase, [
      { ok: true, runIndex: 0, verified: run1Verified, areaLabels: buildAreaLabelMap(run1Verified) },
      { ok: true, runIndex: 1, verified: run2Verified, areaLabels: buildAreaLabelMap(run2Verified) },
    ]);

    expect(scored.unsupportedConfirmed).toHaveLength(1);
    expect(scored.missedItems.length).toBeGreaterThanOrEqual(2);
    expect(scored.runDifferences.map((d) => d.area)).toContain("style");

    const summary = aggregateEvalResults([scored], 2, "2027-01-02");
    expect(summary.inconsistentCasesCount).toBe(1);
    const md = formatEvalReportMarkdown(summary, [scored], {
      delayMs: 1500,
      modelLabel: "test-model",
    });
    expect(md).toContain("API errors (never counted as passes) | 0");
    expect(md).toContain("Unsupported `Confirmed` items");
  });
});
