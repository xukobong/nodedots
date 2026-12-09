/**
 * CI renderers for the Pre-flight report: Markdown for job summaries and
 * pull request comments, and GitHub workflow commands for inline
 * annotations. Report text comes from analyzed repository content, so
 * both renderers neutralize markup and command syntax.
 */
import type { Finding, ImpactReport } from "@nodedots/engine/types";
import { findings } from "@/workspace/model";

export interface RenderMetadata {
  mode: string;
  base: string;
  head: string;
  selectedChanges: number;
}

export interface RenderPolicy {
  failOn: string;
  requireFull: boolean;
  exitCode: number;
}

function oneLine(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ");
}

/** Plain text safe inside Markdown: no HTML, links, emphasis, or tables. */
export function markdownText(value: string): string {
  return oneLine(value).replace(/[\\`*_{}[\]()<>#+!|~]/g, (char) => `\\${char}`);
}

/** Inline code span that cannot be closed by the content. */
function markdownCode(value: string): string {
  // GFM tables split on "|" even inside code spans, so it is escaped too.
  const text = oneLine(value).replace(/`/g, "'").replace(/\|/g, "\\|");
  return `\`${text}\``;
}

function shortSha(value: string): string {
  return /^[0-9a-f]{40}$/i.test(value) ? value.slice(0, 7) : value;
}

const SEVERITY_LABEL: Record<Finding["severity"], string> = { high: "High", medium: "Medium", low: "Low" };

export function renderMarkdown(report: ImpactReport, metadata: RenderMetadata, policy: RenderPolicy): string {
  const items = findings(report);
  const lines = [
    "## NodeDots Pre-flight",
    "",
    `${markdownCode(shortSha(metadata.base))} → ${markdownCode(shortSha(metadata.head))} · ${metadata.selectedChanges} changed files · ${report.coverage.analyzedFiles} files examined · ${markdownText(report.coverage.completeness)} coverage`,
    "",
  ];
  if (metadata.selectedChanges === 0) lines.push("No changes selected.", "");
  else if (items.length === 0) lines.push("No observations in the checked scope. This does not establish safety.", "");
  else {
    lines.push("| Severity | State | Finding | Location |", "| --- | --- | --- | --- |");
    for (const item of items) {
      const evidence = item.evidence[0];
      const location = evidence ? markdownCode(`${evidence.path}:${evidence.startLine}`) : "";
      lines.push(`| ${SEVERITY_LABEL[item.severity]} | ${item.state.replace("_", " ")} | ${markdownText(item.title)} | ${location} |`);
    }
    lines.push("");
    lines.push("<details><summary>Details and next steps</summary>", "");
    for (const item of items) {
      lines.push(`**${markdownText(item.title)}**`, "", markdownText(item.explanation), "");
      for (const evidence of item.evidence) {
        lines.push(`- ${markdownCode(`${evidence.path}:${evidence.startLine}`)}${evidence.baseSide ? " (base)" : ""}: ${markdownText(evidence.note)}`);
      }
      lines.push(`- Next: ${markdownText(item.nextStep)}`, "");
    }
    lines.push("</details>", "");
  }
  const limits = [
    ...report.coverage.notes.map((note) => `Coverage: ${markdownText(note)}`),
    ...report.unknown.map((unknown) => `Unknown: ${markdownText(unknown.detail)}`),
    ...report.coverage.skippedFiles.map((skip) => `Skipped: ${markdownCode(skip.path)}, ${markdownText(skip.reason)}`),
  ];
  if (limits.length > 0) {
    lines.push("<details><summary>Scope and limits</summary>", "", ...limits.map((line) => `- ${line}`), "", "</details>", "");
  }
  lines.push(
    `Policy: fail-on ${markdownText(policy.failOn)}, require-full ${policy.requireFull}, exit ${policy.exitCode}. Advisory static analysis; keep tests and human review.`,
  );
  return lines.join("\n") + "\n";
}

/** Escape a workflow-command message (GitHub Actions toolkit rules). */
function commandData(value: string): string {
  return value.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}

/** Escape a workflow-command property value. */
function commandProperty(value: string): string {
  return commandData(value).replace(/:/g, "%3A").replace(/,/g, "%2C");
}

const ANNOTATION_LEVEL: Record<Finding["severity"], "error" | "warning" | "notice"> = {
  high: "error",
  medium: "warning",
  low: "notice",
};

/**
 * One annotation per finding, anchored to its first head-side evidence.
 * Uncertain findings are notices regardless of severity. Every value is
 * escaped, so repository text stays on its annotation's line and cannot
 * start another workflow command.
 */
export function renderGithub(report: ImpactReport, metadata: RenderMetadata, policy: RenderPolicy): string {
  const items = findings(report);
  const lines = [
    `NodeDots Pre-flight: ${metadata.selectedChanges} changed files, ${items.length} findings, ${report.coverage.completeness} coverage.`,
  ];
  for (const item of items) {
    const evidence = item.evidence.find((entry) => !entry.baseSide);
    const level = item.state === "UNCERTAIN" ? "notice" : ANNOTATION_LEVEL[item.severity];
    const properties = [`title=${commandProperty(`NodeDots: ${oneLine(item.title)}`)}`];
    if (evidence !== undefined) {
      properties.unshift(`file=${commandProperty(evidence.path)}`, `line=${evidence.startLine}`, `endLine=${evidence.endLine}`);
    }
    const message = `${oneLine(item.explanation)}\nNext: ${oneLine(item.nextStep)}`;
    lines.push(`::${level} ${properties.join(",")}::${commandData(message)}`);
  }
  lines.push(`Policy: fail-on ${policy.failOn}; require-full ${policy.requireFull}; exit ${policy.exitCode}.`);
  return lines.join("\n") + "\n";
}
