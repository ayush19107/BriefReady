import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const tempDir = mkdtempSync(path.join(tmpdir(), "briefready-eval-"));
const outfile = path.join(tempDir, "eval.mjs");

try {
  await build({
    entryPoints: [path.resolve("scripts/eval-entry.ts")],
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    outfile,
    alias: {
      "@": path.resolve("."),
    },
    logLevel: "error",
  });

  const args = process.argv.slice(2);
  const result = spawnSync(process.execPath, [outfile, ...args], {
    stdio: "inherit",
    cwd: process.cwd(),
  });
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
