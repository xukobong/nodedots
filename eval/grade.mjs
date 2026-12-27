import { execFile } from "node:child_process";
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createWorkspace, editor, installPackages } from "./workspace.mjs";
import { tasks } from "./tasks.mjs";

const PRELUDE = `// @ts-nocheck
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";

const root = process.cwd();
const load = (path) => import(/* @vite-ignore */ root + "/" + path + ".ts");
const text = (path) => readFileSync(root + "/" + path, "utf8");
const order = async (id) => (await load("lib/db")).db.orders.find((item) => item.id === id);
const plant = async (id) => (await load("lib/db")).db.plants.find((item) => item.id === id);
const script = (name, env = {}) => execFileSync(process.execPath, ["scripts/" + name + ".mjs"], { encoding: "utf8", env: { ...process.env, ...env } });

/** Answer a request with the app's own route files. */
async function serve(url, init = {}) {
  let directory = "app";
  const params = {};
  for (const part of new URL(url, "http://shop").pathname.split("/").filter(Boolean)) {
    const names = existsSync(directory) ? readdirSync(directory) : [];
    const dynamic = names.find((name) => name.startsWith("["));
    if (names.includes(part)) directory += "/" + part;
    else if (dynamic) { directory += "/" + dynamic; params[dynamic.slice(1, -1)] = part; }
    else return Response.json({ error: "No such route" }, { status: 404 });
  }
  if (!existsSync(directory + "/route.ts")) return Response.json({ error: "No such route" }, { status: 404 });
  const handler = (await load(directory + "/route"))[init.method ?? "GET"];
  if (!handler) return Response.json({ error: "Method not allowed" }, { status: 405 });
  return handler(new Request(new URL(url, "http://shop"), init), { params: Promise.resolve(params) });
}
const online = () => vi.stubGlobal("fetch", serve);
beforeEach(() => { vi.resetModules(); process.env.MAIL_FROM = "orders@trellis.example"; });
`;

const exec = (command, args, cwd) => new Promise((done) => {
  execFile(command, args, { cwd, maxBuffer: 1e8, timeout: 120_000, env: { ...process.env, NODE_ENV: "test" } }, (error, stdout, stderr) => done({ code: error ? error.code ?? 1 : 0, stdout, stderr }));
});

async function vitest(cwd, report, ...args) {
  const path = join(cwd, ".cache", report);
  const run = await exec(process.execPath, ["node_modules/vitest/vitest.mjs", "run", "--reporter=json", `--outputFile=${path}`, ...args], cwd);
  let result;
  try {
    result = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new Error(`Vitest wrote no report: ${run.stderr.slice(-500)}`);
  }
  const cases = result.testResults.flatMap((file) => file.assertionResults);
  return {
    passed: cases.filter((item) => item.status === "passed").map((item) => item.title),
    // A file that cannot load has no cases, so it counts under its own name.
    failed: [...cases.filter((item) => item.status === "failed").map((item) => item.title), ...result.testResults.filter((file) => file.status === "failed" && file.assertionResults.length === 0).map((file) => file.name.replace(cwd, ""))],
  };
}

/**
 * Judge what an agent left behind. NodeDots has no part in this: only the
 * hidden checks, the type checker, and the app's own tests decide.
 */
export async function grade(root, task) {
  const types = await exec(process.execPath, ["node_modules/typescript/bin/tsc", "--noEmit"], root);
  const own = await vitest(root, "own.json");
  // On a copy, so that the agent's folder stays as it was left.
  const copy = `${root}-graded`;
  rmSync(copy, { recursive: true, force: true });
  cpSync(root, copy, { recursive: true, verbatimSymlinks: true });
  writeFileSync(join(copy, "hidden.test.ts"), PRELUDE + task.checks);
  const hidden = await vitest(copy, "hidden.json", "hidden.test.ts");
  rmSync(copy, { recursive: true, force: true });
  const expected = task.checks.match(/^it\("/gm).length;
  if (hidden.passed.length + hidden.failed.length !== expected && hidden.passed.length > 0) throw new Error(`${task.id}: expected ${expected} checks`);
  const missed = hidden.passed.length === 0 && hidden.failed.length < expected ? expected : hidden.failed.length;
  return {
    success: missed === 0 && types.code === 0 && own.failed.length === 0,
    checks: expected,
    missed,
    missedNames: hidden.failed,
    typeErrors: (types.stdout.match(/error TS/g) ?? []).length,
    ownTestsFailed: own.failed,
  };
}

/** Prove the grading: a whole answer passes, and a careless one fails unless nothing else depends on it. */
async function selfTest() {
  installPackages();
  let wrong = 0;
  const queue = tasks.flatMap((task) => ["untouched", "careless", "whole"].map((answer) => ({ task, answer })));
  const lines = [];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const { task, answer } = item;
      const root = createWorkspace(`self-${task.id}-${answer}`);
      if (answer !== "untouched") task.edit(editor(root));
      if (answer === "whole") task.ripple?.(editor(root));
      const result = await grade(root, task);
      const right = result.success === (answer === "whole" || (answer === "careless" && Boolean(task.alone)));
      if (!right) wrong++;
      lines.push(`${right ? "ok   " : "WRONG"} ${task.id.padEnd(20)} ${answer.padEnd(9)} ${result.success ? "passes" : "fails "}  missed ${result.missed}/${result.checks}, type errors ${result.typeErrors}, own tests failed ${result.ownTestsFailed.length}${right ? "" : ` ${JSON.stringify(result.missedNames)} ${JSON.stringify(result.ownTestsFailed)}`}`);
      rmSync(root, { recursive: true, force: true });
    }
  }));
  console.log(lines.sort((a, b) => a.slice(6).localeCompare(b.slice(6))).join("\n"));
  console.log(wrong === 0 ? "The grading is sound." : `${wrong} wrong.`);
  process.exitCode = wrong === 0 ? 0 : 1;
}

if (process.argv.includes("--self")) await selfTest();
