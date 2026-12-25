import { analyze } from "@nodedots/engine";
import type { AnalysisInput, Finding, ImpactReport } from "@nodedots/engine/types";
import { findings } from "@/workspace/model";
import { snapshot } from "./git";
import type { Options } from "./options";

/** These rules compare files in the whole repository, so they also find what the change did not cause. */
const WHOLE_REPOSITORY = new Set(["API_ROUTE_001", "API_METHOD_001", "PRISMA_ENUM_001"]);

/** The usual limit would let older findings crowd out new ones. `renderAgent` has its own. */
const EVERYTHING = { enrichment: false, maxFindings: Infinity } as const;

/** What a finding says, without line numbers, which move when code above them does. */
const claim = (finding: Finding) => JSON.stringify([finding.ruleId, finding.title, finding.evidence.map(({ path, note }) => [path, note])]);

/** The findings that the base has too. */
async function olderFindings(input: AnalysisInput, report: ImpactReport): Promise<Set<Finding>> {
    const candidates = findings(report).filter(item => WHOLE_REPOSITORY.has(item.ruleId));
    if (candidates.length === 0)
        return new Set();
    const changed = new Set(input.changes.map(change => change.path));
    const files = [...input.files.filter(file => !changed.has(file.path)), ...input.changes.flatMap(({ path, base }) => base === null ? [] : [{ path, content: base }])];
    const before = new Set(findings(await analyze({ ...input, files, changes: [] }, EVERYTHING)).map(claim));
    return new Set(candidates.filter(item => before.has(claim(item))));
}

/** Compare the selected snapshots, and never call an incomplete comparison full. */
export async function check(options: Options) {
    const agent = options.format === "agent";
    const { input, metadata } = await snapshot(options), report = await analyze(input, agent ? EVERYTHING : { enrichment: false });
    if (metadata.selectedChanges > 0 && input.changes.length === 0)
        report.coverage.completeness = "unsupported";
    if (input.retrievalNotes!.truncation.length && report.coverage.completeness === "full")
        report.coverage.completeness = "partial";
    // An agent takes each finding as its own to fix, so it is told only about those its change caused.
    const older = agent ? await olderFindings(input, report) : new Set<Finding>();
    return { report, metadata, older };
}
