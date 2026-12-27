import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { arms, installCli } from "./arms.mjs";
import { grade } from "./grade.mjs";
import { tasks } from "./tasks.mjs";
import { summarize } from "./transcript.mjs";
import { EVAL, createWorkspace, diff, installPackages, parseBundle } from "./workspace.mjs";

const { values: options } = parseArgs({
  options: {
    name: { type: "string" },
    model: { type: "string", default: "claude-sonnet-5-6" },
    effort: { type: "string", default: "medium" },
    tasks: { type: "string" },
    arms: { type: "string", default: Object.keys(arms).join(",") },
    runs: { type: "string", default: "5" },
    "at-once": { type: "string", default: "3" },
    "max-usd": { type: "string" },
    "max-usd-per-run": { type: "string", default: "1" },
    minutes: { type: "string", default: "10" },
  },
});
const limit = Number(options["max-usd"]);
if (!options.name || !/^[\w-]+$/.test(options.name) || !(limit > 0)) {
  console.error("Usage: node eval/run.mjs --name NAME --max-usd TOTAL [--model ID] [--effort LEVEL] [--tasks a,b] [--arms plain,context,full] [--runs 5] [--at-once 3] [--max-usd-per-run 1] [--minutes 10]\nThis starts AI agents and costs money. It stops starting runs when --max-usd could be passed.");
  process.exit(2);
}
const pick = (text, all, what) => (text ? text.split(",") : all).map((name) => {
  if (!all.includes(name)) throw new Error(`Unknown ${what}: ${name}`);
  return name;
});
const chosenArms = pick(options.arms, Object.keys(arms), "arm");
const chosenTasks = pick(options.tasks, tasks.map((task) => task.id), "task").map((id) => tasks.find((task) => task.id === id));

const out = join(EVAL, "results", options.name), log = join(out, "runs.jsonl");
mkdirSync(join(out, "transcripts"), { recursive: true });
const done = existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];
const finished = new Set(done.filter((run) => !run.error).map((run) => run.key));
let spent = done.reduce((sum, run) => sum + (run.costUsd ?? 0), 0);

// Every task once in each arm before any task runs twice, with the arms taking turns to go first.
const queue = [];
for (let run = 1; run <= Number(options.runs); run++)
  chosenTasks.forEach((task, index) => {
    const turn = (run + index) % chosenArms.length;
    for (const arm of [...chosenArms.slice(turn), ...chosenArms.slice(0, turn)]) {
      const key = `${task.id}-${arm}-${run}`;
      if (!finished.has(key)) queue.push({ key, task, arm, run });
    }
  });

const known = parseBundle(readFileSync(join(EVAL, "shop.txt"), "utf8")).map((file) => file.path);
// The agent gets what it needs to start, reach the network, and sign in. Nothing else from here reaches it.
const PASSED = /^(PATH|HOME|USER|LOGNAME|SHELL|LANG|LC_\w+|TERM|TZ|TMP|TMPDIR|TEMP|(HTTPS?|NO|ALL)_PROXY|NODE_EXTRA_CA_CERTS|SSL_CERT_FILE|SystemRoot|USERPROFILE|APPDATA|LOCALAPPDATA|ANTHROPIC_\w+|CLAUDE_\w+)$/i;
const KEPT_BACK = new Set(["CLAUDE_PROJECT_DIR", "CLAUDE_EFFORT", "CLAUDE_CODE_SYNC_PLUGINS", "CLAUDE_CODE_SYNC_SKILLS", "CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD", "CLAUDE_ADDITIONAL_DIRECTORIES"]);
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => PASSED.test(name) && !KEPT_BACK.has(name))),
  // Claude Code keeps its own sign-in, and hides it from the commands that the agent runs.
  CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1",
};

function agent(root, prompt, args) {
  return new Promise((resolve) => {
    const child = spawn(process.env.CLAUDE_BIN || "claude", ["-p", prompt, "--output-format", "stream-json", "--verbose", "--model", options.model, "--effort", options.effort, "--setting-sources", "project", "--permission-mode", "acceptEdits", "--no-session-persistence", "--max-budget-usd", options["max-usd-per-run"], ...args], { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "", stderr = "";
    child.stdout.setEncoding("utf8").on("data", (text) => { stdout += text; });
    child.stderr.setEncoding("utf8").on("data", (text) => { stderr += text; });
    const timer = setTimeout(() => child.kill(), Number(options.minutes) * 60_000);
    child.on("error", (error) => { stderr += error.message; });
    child.on("close", (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }); });
  });
}

installPackages();
installCli();
let active = 0, failures = 0;
const perRun = Number(options["max-usd-per-run"]);
async function worker() {
  // Leave room for every run already going to reach its own limit.
  while (queue.length > 0 && spent + (active + 1) * perRun <= limit && failures < 3) {
    const { key, task, arm, run } = queue.shift();
    active++;
    const record = { key, task: task.id, arm, run, alone: Boolean(task.alone), effort: options.effort };
    try {
      const root = createWorkspace(key, arms[arm].setup);
      const { code, stdout, stderr } = await agent(root, task.prompt, arms[arm].args);
      writeFileSync(join(out, "transcripts", `${key}.jsonl`), stdout);
      const summary = summarize(stdout.split("\n"), root, known);
      if (summary === null) throw new Error(`The agent stopped without a result (code ${code}). ${stderr.slice(-300)}`);
      Object.assign(record, summary);
      spent += summary.costUsd;
      // The answers are in this folder. An agent that came across it was not tested fairly.
      if (stdout.includes(EVAL)) throw new Error("The agent saw the benchmark's own files.");
      const connected = summary.servers.join() === (arm === "plain" ? "" : "nodedots:connected");
      if (!connected) throw new Error(`Unexpected MCP servers: ${summary.servers.join() || "none"}`);
      if (/error/.test(summary.ended) && summary.costUsd === 0) throw new Error(`The agent could not run: ${summary.ended}`);
      writeFileSync(join(out, "transcripts", `${key}.diff`), diff(root));
      Object.assign(record, await grade(root, task));
      failures = 0;
    } catch (error) {
      record.error = error.message;
      failures++;
    }
    active--;
    appendFileSync(log, `${JSON.stringify(record)}\n`);
    console.log(`${key.padEnd(30)} ${record.error ? `ERROR ${record.error}` : `${record.success ? "pass" : `FAIL (missed ${record.missedNames.join(", ") || "none"})`}  ${record.filesOpened} files, ${record.turns} turns, ${Math.round(record.seconds)} s, $${record.costUsd.toFixed(3)}`}   total $${spent.toFixed(2)}`);
  }
}
await Promise.all(Array.from({ length: Number(options["at-once"]) }, worker));
if (failures >= 3) console.log("Stopped after three errors in a row.");
console.log(queue.length === 0 ? "All runs are done." : `${queue.length} runs left. Run the same command again to go on, with a higher --max-usd if the limit was reached.`);
