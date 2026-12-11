/**
 * The GitHub Action script against a shallow clone checked out at a pull
 * request merge commit, as actions/checkout leaves it.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const script = resolve(__dirname, "../../action/check.sh");
const cli = resolve(__dirname, "../../packages/cli/dist/nodedots.cjs");
let root = "";
let workspace = "";
let before = "";

function git(cwd: string, ...args: string[]) {
  return execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", ...args], {
    cwd,
    encoding: "utf8",
  }).trim();
}

function action(env: Record<string, string>) {
  const summary = join(root, "summary.md");
  const output = join(root, "output");
  writeFileSync(summary, "");
  writeFileSync(output, "");
  const result = spawnSync("bash", [script], {
    cwd: workspace,
    encoding: "utf8",
    env: {
      ...process.env,
      GITHUB_ACTIONS: "true",
      GITHUB_WORKSPACE: workspace,
      GITHUB_STEP_SUMMARY: summary,
      GITHUB_OUTPUT: output,
      NODEDOTS_CLI_PATH: cli,
      ...env,
    },
  });
  return { ...result, summary: readFileSync(summary, "utf8"), output: readFileSync(output, "utf8") };
}

const runnable = process.platform !== "win32";

describe.runIf(runnable)("GitHub Action script", { timeout: 60000 }, () => {
  beforeAll(() => {
    execFileSync(process.execPath, ["scripts/build-cli.mjs"], { cwd: resolve(__dirname, "../.."), stdio: "ignore" });
    root = mkdtempSync(join(tmpdir(), "nodedots-action-"));
    const origin = join(root, "origin");
    execFileSync("git", ["init", "-q", origin]);
    git(origin, "config", "user.email", "fixture@example.invalid");
    git(origin, "config", "user.name", "Fixture");
    writeFileSync(join(origin, "lib.ts"), "export const a = 1;\n");
    writeFileSync(join(origin, ".env.template"), "");
    git(origin, "add", ".");
    git(origin, "commit", "-qm", "base");
    git(origin, "checkout", "-qb", "feature");
    writeFileSync(join(origin, "lib.ts"), "export const a = () => process.env.NEW_KEY;\n");
    git(origin, "commit", "-qam", "change");
    git(origin, "checkout", "-q", "-");
    writeFileSync(join(origin, "base-only.ts"), "export const b = () => process.env.BASE_ONLY;\n");
    git(origin, "add", ".");
    git(origin, "commit", "-qm", "main");
    git(origin, "merge", "-q", "--no-ff", "feature", "-m", "merge");
    before = git(origin, "rev-parse", "HEAD~1");
    workspace = join(root, "workspace");
    execFileSync("git", ["clone", "-q", "--depth", "1", `file://${origin}`, workspace]);
  });

  afterAll(() => {
    if (root.startsWith(join(tmpdir(), "nodedots-action-"))) rmSync(root, { recursive: true, force: true });
  });

  it("annotates only what the pull request changes and applies the policy", () => {
    const result = action({ NODEDOTS_EVENT: "pull_request", NODEDOTS_FAIL_ON: "medium" });
    expect(result.status).toBe(1);
    expect(result.output).toContain("exit-code=1");
    expect(result.stdout).toContain("::warning file=lib.ts,line=1");
    expect(result.stdout).toContain("NEW_KEY");
    // Changes that reached the base branch separately are not the PR's.
    expect(result.stdout).not.toContain("BASE_ONLY");
    expect(result.summary).toContain("## NodeDots Pre-flight");
    expect(result.summary).toContain(".env.template");
    // The summary reports the policy that decided the step.
    expect(result.summary).toContain("fail-on medium, require-full false, exit 1");
  });

  it("is advisory by default", () => {
    const result = action({ NODEDOTS_EVENT: "pull_request" });
    expect(result.status).toBe(0);
  });

  it("compares pushes with the previous tip and skips new branches", () => {
    expect(action({ NODEDOTS_EVENT: "push", NODEDOTS_PUSH_BEFORE: before }).stdout).toContain("NEW_KEY");
    const fresh = action({ NODEDOTS_EVENT: "push", NODEDOTS_PUSH_BEFORE: "0".repeat(40) });
    expect(fresh.status).toBe(0);
    expect(fresh.stdout).toContain("nothing to compare");
  });

  it("rejects invalid inputs before running anything", () => {
    const result = action({ NODEDOTS_EVENT: "pull_request", NODEDOTS_FAIL_ON: "low; touch pwned" });
    expect(result.status).toBe(2);
    expect(result.stdout).toContain("fail-on must be");
    expect(action({ NODEDOTS_EVENT: "pull_request", NODEDOTS_VERSION: "latest" }).status).toBe(2);
    expect(action({ NODEDOTS_EVENT: "workflow_dispatch" }).status).toBe(2);
  });
});
