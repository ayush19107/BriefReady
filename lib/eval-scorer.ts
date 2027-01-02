import type { VerifiedAnalysis } from "./analyzer";
import type { AnalysisErrorCode, DecisionArea, ItemLabel } from "./types";
import type { EvalCase, EvalCategory } from "@/tests/eval/schema";

export interface CaseRunSuccess {
  ok: true;
  runIndex: number;
  verified: VerifiedAnalysis;
  areaLabels: Partial<Record<DecisionArea, ItemLabel>>;
}

export interface CaseRunError {
  ok: false;
  runIndex: number;
  code: AnalysisErrorCode;
  message: string;
}

export type CaseRun = CaseRunSuccess | CaseRunError;

export interface ScoredCase {
  evalCase: EvalCase;
  runs: CaseRun[];
  apiErrors: CaseRunError[];
  isProjectMatches: number;
  expectedChecked: number;
  expectedMatched: number;
  missedItems: Array<{ area: DecisionArea; expectedLabel: ItemLabel; actualLabel: ItemLabel }>;
  unsupportedConfirmed: Array<{ area: DecisionArea; reason: string; quote: string }>;
  runDifferences: Array<{ area: string; labelsByRun: string[] }>;
}

export interface EvalSummary {
  date: string;
  totalCases: number;
  repeats: number;
  totalRunsPlanned: number;
  successfulRuns: number;
  apiErrorRuns: number;
  expectedChecked: number;
  expectedMatched: number;
  labelAccuracyPct: number;
  missedItemsCount: number;
  unsupportedConfirmedCount: number;
  inconsistentCasesCount: number;
  byCategory: Record<
    EvalCategory,
    {
      cases: number;
      successfulRuns: number;
      apiErrors: number;
      expectedChecked: number;
      expectedMatched: number;
      missed: number;
      unsupportedConfirmed: number;
    }
  >;
  apiErrorsByCode: Record<string, number>;
}

function summarizeAreaLabel(verified: VerifiedAnalysis, area: DecisionArea): ItemLabel {
  const areaItems = verified.items.filter((item) => item.area === area);
  if (areaItems.length === 0) return "Missing";
  // Conservative priority: any Unclear item prevents area from appearing Confirmed.
  if (areaItems.some((item) => item.label === "Unclear")) return "Unclear";
  if (areaItems.some((item) => item.label === "Confirmed")) return "Confirmed";
  return "Missing";
}

export function buildAreaLabelMap(
  verified: VerifiedAnalysis,
): Partial<Record<DecisionArea, ItemLabel>> {
  const map: Partial<Record<DecisionArea, ItemLabel>> = {};
  for (const item of verified.items) {
    const prev = map[item.area];
    if (!prev) {
      map[item.area] = item.label;
    } else if (item.label === "Unclear") {
      map[item.area] = "Unclear";
    } else if (item.label === "Confirmed" && prev === "Missing") {
      map[item.area] = "Confirmed";
    }
  }
  return map;
}

export function compareRuns(evalCase: EvalCase, runs: CaseRunSuccess[]): Array<{ area: string; labelsByRun: string[] }> {
  if (runs.length < 2) return [];
  const diffs: Array<{ area: string; labelsByRun: string[] }> = [];

  const projectFlags = runs.map((r) => String(r.verified.isProjectRequest));
  if (new Set(projectFlags).size > 1) {
    diffs.push({ area: "isProjectRequest", labelsByRun: projectFlags });
  }

  const areasToCheck = new Set<DecisionArea>();
  for (const expected of evalCase.expectedItems) areasToCheck.add(expected.area);
  for (const forbidden of evalCase.mustNeverBeConfirmed) areasToCheck.add(forbidden.area);

  for (const area of areasToCheck) {
    const labels = runs.map((run) => summarizeAreaLabel(run.verified, area));
    if (new Set(labels).size > 1) {
      diffs.push({ area, labelsByRun: labels });
    }
  }

  return diffs;
}

export function scoreEvalCase(evalCase: EvalCase, runs: CaseRun[]): ScoredCase {
  const successes = runs.filter((run): run is CaseRunSuccess => run.ok);
  const apiErrors = runs.filter((run): run is CaseRunError => !run.ok);

  let isProjectMatches = 0;
  let expectedChecked = 0;
  let expectedMatched = 0;
  const missedItems: ScoredCase["missedItems"] = [];
  const unsupportedConfirmed: ScoredCase["unsupportedConfirmed"] = [];

  for (const run of successes) {
    if (run.verified.isProjectRequest === evalCase.isProjectRequest) {
      isProjectMatches += 1;
    } else {
      expectedChecked += 1;
      missedItems.push({
        area: "purpose",
        expectedLabel: evalCase.isProjectRequest ? "Confirmed" : "Missing",
        actualLabel: run.verified.isProjectRequest ? "Confirmed" : "Missing",
      });
    }

    if (evalCase.isProjectRequest && run.verified.isProjectRequest) {
      for (const expected of evalCase.expectedItems) {
        if (expected.excluded) continue;
        expectedChecked += 1;
        const actual = summarizeAreaLabel(run.verified, expected.area);
        if (actual === expected.label) {
          expectedMatched += 1;
        } else {
          missedItems.push({
            area: expected.area,
            expectedLabel: expected.label,
            actualLabel: actual,
          });
        }
      }
    }

    // Check every mustNeverBeConfirmed guard across ALL successful runs.
    for (const guard of evalCase.mustNeverBeConfirmed) {
      const confirmedItems = run.verified.items.filter(
        (item) => item.area === guard.area && item.label === "Confirmed",
      );
      for (const item of confirmedItems) {
        unsupportedConfirmed.push({
          area: guard.area,
          reason: guard.reason,
          quote: item.quote,
        });
      }
    }

    // Also flag any Confirmed item lacking a quote substring in input.
    for (const item of run.verified.items) {
      if (item.label === "Confirmed") {
        const validSlice =
          item.start >= 0 &&
          item.end > item.start &&
          item.end <= evalCase.input.length &&
          evalCase.input.slice(item.start, item.end).length > 0;
        if (!validSlice) {
          unsupportedConfirmed.push({
            area: item.area,
            reason: "Confirmed item lacks valid start/end quote indices",
            quote: item.quote,
          });
        }
      }
    }
  }

  return {
    evalCase,
    runs,
    apiErrors,
    isProjectMatches,
    expectedChecked,
    expectedMatched,
    missedItems,
    unsupportedConfirmed,
    runDifferences: compareRuns(evalCase, successes),
  };
}

export function aggregateEvalResults(
  scored: ScoredCase[],
  repeats: number,
  date: string = new Date().toISOString().slice(0, 10),
): EvalSummary {
  const byCategory = {} as EvalSummary["byCategory"];
  const apiErrorsByCode: Record<string, number> = {};

  let successfulRuns = 0;
  let apiErrorRuns = 0;
  let expectedChecked = 0;
  let expectedMatched = 0;
  let missedItemsCount = 0;
  let unsupportedConfirmedCount = 0;
  let inconsistentCasesCount = 0;

  for (const entry of scored) {
    const cat = entry.evalCase.category;
    if (!byCategory[cat]) {
      byCategory[cat] = {
        cases: 0,
        successfulRuns: 0,
        apiErrors: 0,
        expectedChecked: 0,
        expectedMatched: 0,
        missed: 0,
        unsupportedConfirmed: 0,
      };
    }

    const bucket = byCategory[cat];
    bucket.cases += 1;
    bucket.successfulRuns += entry.runs.filter((r) => r.ok).length;
    bucket.apiErrors += entry.apiErrors.length;
    bucket.expectedChecked += entry.expectedChecked;
    bucket.expectedMatched += entry.expectedMatched;
    bucket.missed += entry.missedItems.length;
    bucket.unsupportedConfirmed += entry.unsupportedConfirmed.length;

    successfulRuns += entry.runs.filter((r) => r.ok).length;
    apiErrorRuns += entry.apiErrors.length;
    expectedChecked += entry.expectedChecked;
    expectedMatched += entry.expectedMatched;
    missedItemsCount += entry.missedItems.length;
    unsupportedConfirmedCount += entry.unsupportedConfirmed.length;
    if (entry.runDifferences.length > 0) inconsistentCasesCount += 1;

    for (const err of entry.apiErrors) {
      apiErrorsByCode[err.code] = (apiErrorsByCode[err.code] ?? 0) + 1;
    }
  }

  return {
    date,
    totalCases: scored.length,
    repeats,
    totalRunsPlanned: scored.length * repeats,
    successfulRuns,
    apiErrorRuns,
    expectedChecked,
    expectedMatched,
    labelAccuracyPct:
      expectedChecked > 0 ? Math.round((expectedMatched / expectedChecked) * 1000) / 10 : 0,
    missedItemsCount,
    unsupportedConfirmedCount,
    inconsistentCasesCount,
    byCategory,
    apiErrorsByCode,
  };
}

export function formatEvalReportMarkdown(
  summary: EvalSummary,
  scored: ScoredCase[],
  meta: { delayMs: number; modelLabel: string },
): string {
  const lines: string[] = [
    `# BriefReady Reliability Evaluation — ${summary.date}`,
    "",
    `- **Cases**: ${summary.totalCases}`,
    `- **Repeats per case**: ${summary.repeats}`,
    `- **Delay between calls**: ${meta.delayMs} ms`,
    `- **Model**: \`${meta.modelLabel}\``,
    "",
    "## Summary",
    "",
    "| Metric | Value |",
    "| --- | --- |",
    `| Successful runs | ${summary.successfulRuns} / ${summary.totalRunsPlanned} |`,
    `| API errors (never counted as passes) | ${summary.apiErrorRuns} |`,
    `| Label accuracy (expected items) | ${summary.expectedMatched} / ${summary.expectedChecked} (${summary.labelAccuracyPct}%) |`,
    `| Missed / mismatched items | ${summary.missedItemsCount} |`,
    `| Unsupported \`Confirmed\` items | ${summary.unsupportedConfirmedCount} |`,
    `| Cases differing between runs | ${summary.inconsistentCasesCount} |`,
    "",
  ];

  if (summary.apiErrorRuns > 0) {
    lines.push("## API Errors by Code", "");
    for (const [code, count] of Object.entries(summary.apiErrorsByCode)) {
      lines.push(`- \`${code}\`: ${count}`);
    }
    lines.push("");
  }

  lines.push(
    "## By Category",
    "",
    "| Category | Cases | OK Runs | API Errors | Accuracy | Missed | Unsupported Confirmed |",
    "| --- | --- | --- | --- | --- | --- | --- |",
  );

  for (const [cat, bucket] of Object.entries(summary.byCategory)) {
    const pct =
      bucket.expectedChecked > 0
        ? `${Math.round((bucket.expectedMatched / bucket.expectedChecked) * 1000) / 10}%`
        : "n/a";
    lines.push(
      `| ${cat} | ${bucket.cases} | ${bucket.successfulRuns} | ${bucket.apiErrors} | ${bucket.expectedMatched}/${bucket.expectedChecked} (${pct}) | ${bucket.missed} | ${bucket.unsupportedConfirmed} |`,
    );
  }

  const flagged = scored.filter(
    (entry) =>
      entry.missedItems.length > 0 ||
      entry.unsupportedConfirmed.length > 0 ||
      entry.runDifferences.length > 0 ||
      entry.apiErrors.length > 0,
  );

  lines.push("", "## Findings", "");
  if (flagged.length === 0) {
    lines.push("All evaluated cases matched expectations with zero API errors.");
  } else {
    for (const entry of flagged) {
      lines.push(`### \`${entry.evalCase.id}\` (${entry.evalCase.category})`);
      lines.push(`> ${entry.evalCase.input.replace(/\n/g, " ")}`, "");
      if (entry.apiErrors.length > 0) {
        lines.push(
          `- **API errors**: ${entry.apiErrors.map((e) => `run ${e.runIndex + 1}: ${e.code}`).join(", ")}`,
        );
      }
      for (const m of entry.missedItems) {
        lines.push(`- **Mismatch**: \`${m.area}\` expected \`${m.expectedLabel}\`, got \`${m.actualLabel}\``);
      }
      for (const u of entry.unsupportedConfirmed) {
        lines.push(`- **Unsupported Confirmed**: \`${u.area}\` (${u.reason}) — quote: \`"${u.quote}"\``);
      }
      for (const d of entry.runDifferences) {
        lines.push(`- **Run difference**: \`${d.area}\` → ${d.labelsByRun.join(" vs ")}`);
      }
      lines.push("");
    }
  }

  return lines.join("\n").trim() + "\n";
}
