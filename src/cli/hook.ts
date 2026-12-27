import type { Readable } from "node:stream";
import { check } from "./check";
import { renderHighFixes } from "./render-agent";

const MAX_INPUT = 10_000_000;

/**
 * A Claude Code Stop hook. When the working tree still has a conclusive
 * high-severity break, it hands the findings back once; the agent can stop on
 * its next try, so a wrong finding never traps it. Anything unexpected, such
 * as a folder without Git, lets the agent stop.
 */
export async function hook(stdin: Readable, fallbackCwd: string): Promise<string> {
    try {
        let text = "";
        stdin.setEncoding("utf8");
        for await (const chunk of stdin) {
            text += chunk;
            if (text.length > MAX_INPUT)
                return "";
        }
        const event = JSON.parse(text) as { stop_hook_active?: unknown; cwd?: unknown };
        if (event.stop_hook_active === true)
            return "";
        const cwd = typeof event.cwd === "string" && event.cwd ? event.cwd : fallbackCwd;
        const { report, older } = await check({ cwd, base: "HEAD", staged: false, includeUntracked: true, format: "agent", failOn: "none", requireFull: false });
        const fixes = renderHighFixes(report, older);
        if (!fixes)
            return "";
        const reason = `NodeDots found code that the uncommitted changes break:\n\n${fixes}\nFix these, then check again with the nodedots_check tool or \`npx nodedots@0 check --include-untracked --format agent\`. If a finding is wrong, or you did not make the change, leave the code as it is and tell the user.`;
        return `${JSON.stringify({ decision: "block", reason })}\n`;
    }
    catch {
        return "";
    }
}
