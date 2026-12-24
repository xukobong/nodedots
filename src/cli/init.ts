import { lstat, mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative } from "node:path";
import { AGENT_FILES, type AgentFile } from "./agent-files";
import { git } from "./git";
import { CliError, type Agent, type InitOptions } from "./options";

const SIGNS: Record<Agent, string[]> = { claude: [".claude", "CLAUDE.md", ".mcp.json"], cursor: [".cursor", ".cursorrules"], codex: ["AGENTS.md", ".codex"] };
const NAMES: Record<Agent, string> = { claude: "Claude Code", cursor: "Cursor", codex: "Codex and other agents that read AGENTS.md" };

const exists = (path: string) => lstat(path).then(() => true, () => false);

/** Create the file unless something is there. Folders that link outside the repository are refused. */
async function create(root: string, file: AgentFile): Promise<boolean> {
    const target = join(root, file.path);
    let parent = dirname(target);
    while (!(await exists(parent)))
        parent = dirname(parent);
    const inside = relative(root, await realpath(parent));
    if (inside.startsWith("..") || isAbsolute(inside))
        throw new CliError(`${file.path} is in a folder that links outside this repository, so it was not written.`);
    if (await exists(target))
        return false;
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, file.content, { flag: "wx" });
    return true;
}

export async function init(options: InitOptions): Promise<string> {
    let root: string;
    try {
        root = await realpath((await git(options.cwd, ["rev-parse", "--show-toplevel"])).toString("utf8").trim());
    }
    catch {
        throw new CliError("Choose an accessible Git repository with --cwd.");
    }
    let agents = options.agents;
    if (agents === null) {
        agents = [];
        for (const agent of Object.keys(SIGNS) as Agent[])
            for (const sign of SIGNS[agent])
                if (!agents.includes(agent) && await exists(join(root, sign)))
                    agents.push(agent);
        // AGENTS.md is the one file most agents read.
        if (agents.length === 0)
            agents = ["codex"];
    }
    const lines: string[] = [], manual: AgentFile[] = [];
    for (const agent of agents) {
        lines.push(NAMES[agent]);
        for (const file of AGENT_FILES[agent]) {
            if (await create(root, file)) {
                lines.push(`  created  ${file.path}`);
                continue;
            }
            const current = await readFile(join(root, file.path), "utf8").catch(() => "");
            const done = current.includes("nodedots");
            lines.push(`  kept     ${file.path}${done ? " (already mentions nodedots)" : " (yours; add the part below)"}`);
            if (!done)
                manual.push(file);
        }
    }
    for (const file of manual)
        lines.push("", `Add to ${file.path}:`, "", file.content.trimEnd());
    lines.push("", "Commit these files to share them. Restart the agent to load them; it may ask you to approve the nodedots server.");
    if (options.agents === null)
        lines.push("For other agents, list them: nodedots init --agents claude,cursor,codex");
    return `${lines.join("\n")}\n`;
}
