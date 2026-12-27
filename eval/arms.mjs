import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EVAL, WORK } from "./workspace.mjs";

/** The build under test, copied away from this repository so its path gives nothing away. */
const CLI = join(WORK, "bin/nodedots.cjs");
export function installCli() {
  mkdirSync(join(WORK, "bin"), { recursive: true });
  copyFileSync(join(EVAL, "../packages/cli/dist/nodedots.cjs"), CLI);
}

const TOOLS = ["Bash", "Read", "Edit", "Write", "Grep", "Glob", "Skill"];
const server = JSON.stringify({ mcpServers: { nodedots: { command: "node", args: [CLI, "mcp"] } } });
const common = (mcp, allowed) => ["--strict-mcp-config", "--mcp-config", mcp, "--tools", TOOLS.join(","), "--allowedTools", [...TOOLS, ...allowed].join(",")];

/** The three ways each task is run. The prompt and the built-in tools are the same in all of them. */
export const arms = {
  plain: { setup() {}, args: common('{"mcpServers":{}}', []) },
  context: {
    setup() {},
    args: [...common(server, ["mcp__nodedots__nodedots_context"]), "--disallowedTools", "mcp__nodedots__nodedots_check"],
  },
  // What `nodedots init --agents claude` sets up: both tools, the skill, and the Stop hook.
  full: {
    setup(root) {
      execFileSync(process.execPath, [CLI, "init", "--agents", "claude"], { cwd: root });
      // The files start NodeDots from npm. Start this build instead.
      for (const path of [".claude/settings.json", ".claude/skills/nodedots/SKILL.md"]) {
        const file = join(root, path), before = readFileSync(file, "utf8"), after = before.replaceAll(/npx (-y )?nodedots@0/g, `node ${CLI}`);
        if (after === before) throw new Error(`${path} does not start NodeDots the way this expects.`);
        writeFileSync(file, after);
      }
    },
    args: common(server, ["mcp__nodedots"]),
  },
};
