import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyze } from "@nodedots/engine";
import type { ImpactReport } from "@nodedots/engine/types";
import { help } from "@/cli/options";
import { version } from "@/cli/run";
import { guides, searchDocs } from "./docs";
import { rules } from "./rules";

const allFindings = (report: ImpactReport) =>
  Object.values(report).filter(Array.isArray).flat().filter((item): item is { ruleId: string; severity: string; state: string; title: string } => typeof item === "object" && item !== null && "ruleId" in item);

const tableCells = (slug: string) =>
  guides.find(guide => guide.slug === slug)!.sections.flatMap(section => section.table?.rows.map(row => row[0]) ?? []).join(" ");

describe("rule reference", () => {
  it("documents every rule the engine can report", () => {
    const source = readFileSync("packages/engine/src/rules.ts", "utf8");
    const implemented = [...new Set([...source.matchAll(/ruleId: "([A-Z_]+_\d{3})"/g)].map(match => match[1]))];
    expect(rules.map(rule => rule.id).sort()).toEqual(implemented.sort());
  });

  it.each(rules.map(rule => [rule.id, rule] as const))("%s: the example produces the finding shown", async (id, rule) => {
    const { files, finding } = rule.example;
    const report = await analyze(
      {
        files: files.filter(file => file.unchanged).map(file => ({ path: file.path, content: file.head! })),
        changes: files.filter(file => !file.unchanged).map(({ path, base, head }) => ({ path, base, head })),
      },
      { enrichment: false },
    );
    const match = allFindings(report).find(item => item.ruleId === id);
    expect(match).toMatchObject(finding);
    expect(rule.severity.toLowerCase()).toContain(finding.severity);
  });
});

describe("guides", () => {
  it("lists every CLI option and exit code", () => {
    const cells = tableCells("cli-reference");
    // Not on npm yet, so not on the site. The next version has to document them.
    const unreleased = version === "0.3.1" ? ["--agents", "--changed", "--max-items"] : [];
    for (const flag of help.match(/--[a-z-]+/g)!.filter(flag => !unreleased.includes(flag))) expect(cells).toContain(flag);
    for (const code of ["0", "1", "2", "3"]) expect(cells).toContain(`\`${code}\``);
  });

  it("lists every GitHub Action input", () => {
    const inputs = readFileSync("action.yml", "utf8").split(/^inputs:$/m)[1].split(/^\S/m)[0].match(/^ {2}[a-z-]+(?=:)/gm)!;
    for (const input of inputs) expect(tableCells("github-action")).toContain(`\`${input.trim()}\``);
  });

  it("copies one command at a time", () => {
    for (const guide of guides) for (const section of guide.sections) for (const command of section.commands ?? []) expect(command).not.toContain("\n");
  });
});

describe("docs search", () => {
  it.each([
    ["EXPORT_BREAKAGE", "/doc/rules#EXPORT_BREAKAGE_001"],
    ["was removed but is still imported", "/doc/rules#EXPORT_BREAKAGE_001"],
    ["--fail-on", "/doc/cli-reference#options"],
    ["exit code 3", "/doc/cli-reference#exit-codes"],
  ])("finds %s", (query, href) => {
    expect(searchDocs(query).map(result => result.href)).toContain(href);
  });

  it("returns nothing for an empty or unknown query", () => {
    expect(searchDocs("  ")).toEqual([]);
    expect(searchDocs("zzzzqq")).toEqual([]);
  });
});
