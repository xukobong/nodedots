import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { EVAL } from "./workspace.mjs";

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b), middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const quantile = (values, q) => [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(q * values.length))];

/** A small seeded generator, so the same runs always give the same report. */
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The change from plain to an arm: tasks weigh the same, and tasks are resampled for the range. */
export function change(runs, arm, value, kind) {
  const ids = [...new Set(runs.map((run) => run.task))].filter((id) => ["plain", arm].every((name) => runs.some((run) => run.task === id && run.arm === name)));
  const average = (id, name) => mean(runs.filter((run) => run.task === id && run.arm === name).map(value));
  const effects = ids.map((id) => kind === "ratio" ? Math.log((average(id, arm) + 1e-9) / (average(id, "plain") + 1e-9)) : average(id, arm) - average(id, "plain"));
  if (effects.length === 0) return null;
  const finish = (x) => (kind === "ratio" ? Math.exp(x) - 1 : x), next = random(7);
  const samples = Array.from({ length: 4000 }, () => finish(mean(effects.map(() => effects[Math.floor(next() * effects.length)]))));
  const low = quantile(samples, 0.025), high = quantile(samples, 0.975);
  return { change: finish(mean(effects)), low, high, clear: low > 0 || high < 0 };
}

const MEASURES = [
  // One is added so that a run which opened nothing can still be compared.
  { name: "Files opened", value: (run) => run.filesOpened + 1, show: (x) => String(x - 1), kind: "ratio" },
  { name: "Text read (characters)", value: (run) => run.textRead + 1, show: (x) => Math.round(x - 1).toLocaleString("en-US"), kind: "ratio" },
  { name: "Input tokens", value: (run) => run.inputTokens, show: (x) => Math.round(x).toLocaleString("en-US"), kind: "ratio" },
  { name: "Cost", value: (run) => run.costUsd, show: (x) => `$${x.toFixed(3)}`, kind: "ratio" },
  { name: "Time (seconds)", value: (run) => run.seconds, show: (x) => x.toFixed(0), kind: "ratio" },
];

export function report(all) {
  const runs = all.filter((run) => !run.error);
  const names = ["plain", "context", "full"].filter((arm) => runs.some((run) => run.arm === arm));
  const of = (arm, list = runs) => list.filter((run) => run.arm === arm);
  const percent = (x) => `${x > 0 ? "+" : ""}${Math.round(x * 100)}%`;
  const table = (list) => {
    const rows = [["Measure", ...names, ...names.slice(1).map((arm) => `${arm} against plain (95% range)`)]];
    const cell = (result, show) => (result === null ? "no data" : `${show(result.change)} (${show(result.low)} to ${show(result.high)})${result.clear ? "" : ", not clear"}`);
    rows.push(["Runs", ...names.map((arm) => String(of(arm, list).length)), ...names.slice(1).map(() => "")]);
    rows.push(["Finished correctly", ...names.map((arm) => `${of(arm, list).filter((run) => run.success).length} of ${of(arm, list).length}`), ...names.slice(1).map((arm) => cell(change(list, arm, (run) => Number(run.success), "difference"), (x) => `${x > 0 ? "+" : ""}${Math.round(x * 100)} points`))]);
    rows.push(["Places missed, all runs", ...names.map((arm) => String(of(arm, list).reduce((sum, run) => sum + run.missed, 0))), ...names.slice(1).map((arm) => `${cell(change(list, arm, (run) => run.missed, "difference"), (x) => x.toFixed(2))} a run`)]);
    for (const { name, value, show, kind } of MEASURES) rows.push([`${name}, median (middle half)`, ...names.map((arm) => { const values = of(arm, list).map(value); return `${show(median(values))} (${show(quantile(values, 0.25))} to ${show(quantile(values, 0.75))})`; }), ...names.slice(1).map((arm) => cell(change(list, arm, value, kind), percent))]);
    return rows.map((row, index) => `| ${row.join(" | ")} |${index === 0 ? `\n|${" --- |".repeat(row.length)}` : ""}`).join("\n");
  };
  const linked = runs.filter((run) => !run.alone), alone = runs.filter((run) => run.alone), ids = [...new Set(runs.map((run) => run.task))];
  const use = names.slice(1).map((arm) => `- ${arm}: used context in ${of(arm).filter((run) => run.nodedotsContext > 0).length} of ${of(arm).length} runs, check in ${of(arm).filter((run) => run.nodedotsCheck > 0).length}, and was held back by the hook in ${of(arm).filter((run) => run.heldBack > 0).length}`);
  return [
    `# Results`, "",
    `Model: ${[...new Set(runs.map((run) => run.model))].join(", ")}, effort ${[...new Set(runs.map((run) => run.effort))].join(", ")}. Claude Code ${[...new Set(runs.map((run) => run.agentVersion))].join(", ")}. Total cost: $${all.reduce((sum, run) => sum + (run.costUsd ?? 0), 0).toFixed(2)}.`, "",
    `A change is "not clear" when the range includes no change. Do not claim those.`, "",
    ...(linked.length ? ["## Changes that affect other files", "", table(linked), ""] : []),
    ...(alone.length ? ["## Changes that affect nothing else", "", table(alone), ""] : []),
    "## Use of NodeDots", "", ...use, "",
    "## Finished correctly, by task", "",
    `| Task | ${names.join(" | ")} |`, `|${" --- |".repeat(names.length + 1)}`,
    ...ids.map((id) => `| ${id} | ${names.map((arm) => { const list = of(arm).filter((run) => run.task === id); return `${list.filter((run) => run.success).length} of ${list.length}`; }).join(" | ")} |`), "",
    `Attempts left out because of an error: ${all.length - runs.length}. Runs that looked outside the app folder: ${runs.filter((run) => run.outside.length > 0).length}.`, "",
  ].join("\n");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const folder = join(EVAL, "results", process.argv[2] ?? "");
  const all = readFileSync(join(folder, "runs.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line));
  const text = report(all);
  writeFileSync(join(folder, "README.md"), text);
  console.log(text);
}
