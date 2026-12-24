import { analyze } from "@nodedots/engine";
import { snapshot } from "./git";
import type { Options } from "./options";

/** Compare the selected snapshots, and never call an incomplete comparison full. */
export async function check(options: Options) {
    const { input, metadata } = await snapshot(options), report = await analyze(input, { enrichment: false });
    if (metadata.selectedChanges > 0 && input.changes.length === 0)
        report.coverage.completeness = "unsupported";
    if (input.retrievalNotes!.truncation.length && report.coverage.completeness === "full")
        report.coverage.completeness = "partial";
    return { report, metadata };
}
