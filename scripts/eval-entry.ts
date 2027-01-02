import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { verifyAnalysis } from "@/lib/analyzer";
import {
  aggregateEvalResults,
  buildAreaLabelMap,
  formatEvalReportMarkdown,
  scoreEvalCase,
  type CaseRun,
  type ScoredCase,
} from "@/lib/eval-scorer";
import { analyzeWithGemini } from "@/lib/gemini";
import { EvalDatasetSchema } from "@/tests/eval/schema";

function loadEnvLocal() {
  const envPath = path.resolve(".env.local");
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const rawValue = trimmed.slice(eqIndex + 1).trim();
    const value = rawValue.replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function getArg(name: string): string | undefined {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx === -1) return undefined;
  return process.argv[idx + 1];
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

async function sleep(ms: number) {
  if (ms <= 0) return;
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  loadEnvLocal();

  const delayMs = Math.max(0, Number.parseInt(getArg("delay") ?? "1500", 10) || 0);
  const repeats = Math.max(1, Number.parseInt(getArg("repeats") ?? "1", 10) || 1);
  const category = getArg("category");
  const limitRaw = getArg("limit");
  const limit = limitRaw ? Math.max(1, Number.parseInt(limitRaw, 10) || 1) : null;
  const dryRun = hasFlag("dry-run");
  const today = new Date().toISOString().slice(0, 10);
  const outPath = path.resolve(getArg("out") ?? `docs/reliability/${today}-baseline.md`);

  const rawJson = readFileSync(path.resolve("tests/eval/cases.json"), "utf8");
  const dataset = EvalDatasetSchema.parse(JSON.parse(rawJson));

  let cases = dataset.cases;
  if (category) {
    cases = cases.filter((entry) => entry.category === category);
  }
  if (limit !== null) {
    cases = cases.slice(0, limit);
  }

  console.log(
    `Loaded ${cases.length} eval cases (repeats=${repeats}, delay=${delayMs}ms, dryRun=${dryRun}).`,
  );

  if (dryRun) {
    const byCat: Record<string, number> = {};
    for (const c of cases) byCat[c.category] = (byCat[c.category] ?? 0) + 1;
    console.log("Schema valid. Cases by category:", byCat);
    return;
  }

  const modelLabel = process.env.GEMINI_MODEL?.trim() || "UNSET";
  if (!process.env.GEMINI_API_KEY?.trim() || !process.env.GEMINI_MODEL?.trim()) {
    console.error("Missing GEMINI_API_KEY or GEMINI_MODEL in environment / .env.local.");
    process.exitCode = 1;
    return;
  }

  const scored: ScoredCase[] = [];
  let callCount = 0;

  for (const evalCase of cases) {
    const runs: CaseRun[] = [];
    for (let r = 0; r < repeats; r += 1) {
      if (callCount > 0) await sleep(delayMs);
      callCount += 1;

      const result = await analyzeWithGemini(evalCase.input);
      if (!result.ok) {
        console.log(`[${evalCase.id}] run ${r + 1}/${repeats} -> API ERROR (${result.code})`);
        runs.push({ ok: false, runIndex: r, code: result.code, message: result.message });
      } else {
        const verified = verifyAnalysis(evalCase.input, result.data);
        const areaLabels = buildAreaLabelMap(verified);
        console.log(
          `[${evalCase.id}] run ${r + 1}/${repeats} -> ok (isProject=${verified.isProjectRequest}, discarded=${verified.discardedCount})`,
        );
        runs.push({ ok: true, runIndex: r, verified, areaLabels });
      }
    }
    scored.push(scoreEvalCase(evalCase, runs));
  }

  const summary = aggregateEvalResults(scored, repeats, today);
  const report = formatEvalReportMarkdown(summary, scored, { delayMs, modelLabel });

  mkdirSync(path.dirname(outPath), { recursive: true });
  writeFileSync(outPath, report, "utf8");

  console.log(`\nSaved evaluation report to ${path.relative(process.cwd(), outPath)}`);
  console.log(
    `Accuracy: ${summary.expectedMatched}/${summary.expectedChecked} (${summary.labelAccuracyPct}%) | API errors: ${summary.apiErrorRuns} | Unsupported Confirmed: ${summary.unsupportedConfirmedCount} | Run diffs: ${summary.inconsistentCasesCount}`,
  );
}

main().catch((err) => {
  console.error("Evaluation failed:", err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
