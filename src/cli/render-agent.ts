/**
 * Renders the Pre-flight report for a coding agent: one block per finding,
 * the smallest edit that resolves it, and a status line last. It is a view
 * of the same report as the other formats and adds no analysis.
 *
 * Paths, names and URLs come from the analyzed repository, so every value is
 * kept on one indented line and cannot pose as a FIX or STATUS line.
 */
import { MAX_PUBLISHED_FINDINGS } from "@nodedots/engine/eligibility";
import type { Finding, ImpactReport } from "@nodedots/engine/types";
import { findings } from "@/workspace/model";
import type { RenderMetadata, RenderPolicy } from "./render";

/** Cap on UNKNOWN and SKIPPED lines, which an agent should not act on. */
const MAX_CONTEXT_LINES = 10;

type Label = "FIX" | "REVIEW" | "UNKNOWN";

export function oneLine(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ");
}

function count(total: number, one: string, many = `${one}s`): string {
  return `${total} ${total === 1 ? one : many}`;
}

/** FIX only when the evidence is conclusive and an edit can resolve it. */
export function agentLabel(finding: Finding): Label {
  if (finding.state === "UNCERTAIN") return "UNKNOWN";
  if (finding.state === "ACTION_REQUIRED" || finding.confidence.band !== "high") return "REVIEW";
  return "FIX";
}

/** The finding's own next step, as an instruction with nothing left to a person. */
function instruction(finding: Finding): string {
  const at = finding.evidence.map((entry) => `${entry.path}:${entry.startLine}`);
  if (finding.ruleId === "ENV_EXAMPLE_001") {
    const name = finding.fingerprint.slice(finding.ruleId.length + 1);
    const inventory = finding.evidence.at(-1)?.path;
    if (name && inventory) return `add ${name}= to ${inventory}, without a real value; if a secret manager supplies it, leave it and say so`;
  }
  if (finding.ruleId === "EXPORT_BREAKAGE_001") {
    const imports = finding.evidence.filter((entry) => !entry.baseSide).length;
    return imports > 1 ? "restore the export, or update every file that imports it" : `restore the export, or update the import at ${at[0]}`;
  }
  const step = finding.nextStep.replace(/ before merging\.$/, "").replace(/\.$/, "");
  return step.charAt(0).toLowerCase() + step.slice(1);
}

function block(finding: Finding, label: "FIX" | "REVIEW"): string[] {
  return [
    `${label} ${finding.severity} ${finding.ruleId}`,
    `  ${oneLine(finding.title)}`,
    ...finding.evidence.map((entry) => `  at ${oneLine(entry.path)}:${entry.startLine}${entry.baseSide ? " (before the change)" : ""} ${oneLine(entry.note)}`),
    `  do: ${oneLine(instruction(finding))}`,
    "",
  ];
}

function capped(lines: string[]): string[] {
  if (lines.length <= MAX_CONTEXT_LINES) return lines;
  return [...lines.slice(0, MAX_CONTEXT_LINES), `  and ${lines.length - MAX_CONTEXT_LINES} more; use --format json for all of them`];
}

/** The high-severity fixes alone, for a hook that holds an agent back; empty when there are none. */
export function renderHighFixes(report: ImpactReport, older: ReadonlySet<Finding> = new Set()): string {
  return findings(report)
    .filter((item) => !older.has(item) && agentLabel(item) === "FIX" && item.severity === "high")
    .slice(0, MAX_PUBLISHED_FINDINGS)
    .flatMap((item) => block(item, "FIX"))
    .join("\n");
}

export function renderAgent(report: ImpactReport, metadata: RenderMetadata & { includesUntracked?: boolean }, policy: RenderPolicy, older: ReadonlySet<Finding> = new Set()): string {
  const { coverage } = report;
  // New files are the easiest thing for an agent to leave out of a check.
  const untracked = metadata.mode === "working-tree" && !metadata.includesUntracked ? " New untracked files were not checked; add --include-untracked." : "";
  const exit = policy.exitCode === 1 ? ` Exit 1: --fail-on ${policy.failOn}.` : policy.exitCode === 3 ? " Exit 3: --require-full." : "";
  if (metadata.selectedChanges === 0) return `STATUS nothing checked: no changes against the base. For committed work, add --base REF.${untracked}${exit}\n`;

  const mine = findings(report).filter((item) => !older.has(item));
  const items = mine.slice(0, MAX_PUBLISHED_FINDINGS);
  const fix = items.filter((item) => agentLabel(item) === "FIX");
  const review = items.filter((item) => agentLabel(item) === "REVIEW");
  const unknown = [
    ...items.filter((item) => agentLabel(item) === "UNKNOWN").map((item) => item.title),
    // Skipped files are listed by name below.
    ...report.unknown.filter((item) => item.category !== "skipped" || coverage.skippedFiles.length === 0).map((item) => item.detail),
  ].map((detail) => `UNKNOWN ${oneLine(detail)}`);
  const skipped = coverage.skippedFiles.map((file) => `SKIPPED ${oneLine(file.path)} (${oneLine(file.reason)})`);
  const lines = [...fix.flatMap((item) => block(item, "FIX")), ...review.flatMap((item) => block(item, "REVIEW"))];
  const context = [...capped(unknown), ...capped(skipped)];
  if (context.length > 0) lines.push(...context, "");
  if (older.size > 0) lines.push(`NOTE ${count(older.size, "finding was", "findings were")} there before this change and ${older.size === 1 ? "is" : "are"} left out. Use --format json for ${older.size === 1 ? "it" : "them"}.`, "");

  const withheld = mine.length - items.length + Math.max(0, coverage.totalCandidates - coverage.publishedFindings);
  const scope = [
    ...(coverage.completeness === "full" ? ["full coverage"] : coverage.completeness === "partial" ? ["partial coverage"] : ["none of the changed files could be checked"]),
    ...(skipped.length > 0 ? [`${count(skipped.length, "file")} skipped`] : []),
    ...(unknown.length > 0 ? [`${unknown.length} unknown`] : []),
    ...(withheld > 0 ? [`${count(withheld, "more finding")} not shown`] : []),
  ].join(", ");
  const state =
    coverage.completeness === "unsupported" && items.length === 0
      ? "nothing checked"
      : fix.length + review.length > 0
        ? `${fix.length} to fix, ${review.length} to review`
        : withheld > 0
          ? "incomplete"
          // "Clean" would hide what could not be checked.
          : unknown.length > 0 || coverage.completeness !== "full" ? "nothing to fix" : "clean";
  const next = fix.length > 0 || withheld > 0 ? " Run again after editing." : " Advisory: still run the tests.";
  lines.push(`STATUS ${state}; ${scope}.${next}${untracked}${exit}`);
  return `${lines.join("\n")}\n`;
}
