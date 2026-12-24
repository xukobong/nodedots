import type { Agent } from "./options";

/**
 * The setup files `nodedots init --agents` writes. The copies in
 * `integrations/` are for reading and copying by hand; a test keeps them equal.
 */
export const AGENT_INSTRUCTIONS = "NodeDots reads this repository's JavaScript and TypeScript to show what code depends on what. Call nodedots_context before you edit a file that other code may use, and nodedots_check before you say a change is done.";

const RULES = `- Fix every \`FIX\`, then run it again until none remain.
- Tell the user about every \`REVIEW\`. Don't change code only to clear one.
- Don't act on \`UNKNOWN\` or \`SKIPPED\`.
- If you think a \`FIX\` is wrong, leave the code as it is and say why.

A clean result is advisory. Run the tests as well.
`;

export const AGENTS_MD = `## Before you edit

Before you change a file that other code may use, run
\`npx nodedots@0 context path/to/file.ts\`. Read the files that import what you are
changing. \`unknown\` means the check could not tell, so search for those yourself.

## Before you finish

Run \`npx nodedots@0 check --include-untracked --format agent\`. If you have already
committed, add \`--base\` with the commit you started from.

${RULES}`;

const TOOL_STEPS = `## Before you edit

Before you change a file that other code may use, call \`nodedots_context\` with its
path. Read the files that import what you are changing. \`unknown\` means it could
not tell, so search for those yourself.

## Before you finish

Call \`nodedots_check\`. If you have already committed, set \`base\` to the commit you
started from.

${RULES}
If the tools are not available, run \`npx nodedots@0 context path/to/file.ts\` and
\`npx nodedots@0 check --include-untracked --format agent\` instead.
`;

const DESCRIPTION = "Shows what a JavaScript or TypeScript file connects to before an edit, and what a change broke before it is done. Use when renaming, moving, or removing code, or changing exports, API routes, or environment variables.";

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

export type AgentFile = { path: string; content: string; source: string; section?: boolean };

export const AGENT_FILES: Record<Agent, AgentFile[]> = {
    claude: [
        { path: ".mcp.json", source: "claude-code/mcp.json", content: json({ mcpServers: { nodedots: { command: "npx", args: ["-y", "nodedots@0", "mcp"] } } }) },
        { path: ".claude/settings.json", source: "claude-code/settings.json", content: json({ hooks: { Stop: [{ hooks: [{ type: "command", command: "npx -y nodedots@0 hook stop", timeout: 60 }] }] } }) },
        { path: ".claude/skills/nodedots/SKILL.md", source: "claude-code/SKILL.md", content: `---\nname: nodedots\ndescription: ${DESCRIPTION}\n---\n\n${TOOL_STEPS}` },
    ],
    cursor: [
        { path: ".cursor/mcp.json", source: "cursor/mcp.json", content: json({ mcpServers: { nodedots: { type: "stdio", command: "npx", args: ["-y", "nodedots@0", "mcp", "--cwd", "${workspaceFolder}"] } } }) },
        { path: ".cursor/rules/nodedots.mdc", source: "cursor/nodedots.mdc", content: `---\ndescription: ${DESCRIPTION}\nalwaysApply: true\n---\n\n${TOOL_STEPS}` },
    ],
    codex: [{ path: "AGENTS.md", source: "agents-md.md", content: AGENTS_MD, section: true }],
};
