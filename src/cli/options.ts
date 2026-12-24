export class CliError extends Error {
}
export type Options = {
    cwd: string;
    base: string;
    head?: string;
    staged: boolean;
    includeUntracked: boolean;
    format: "text" | "json" | "markdown" | "github" | "agent";
    failOn: "none" | "high" | "medium" | "low";
    requireFull: boolean;
    envExample?: string;
};
export const help = `NodeDots Pre-flight CLI · source preview

Usage: nodedots check [options]
       nodedots context FILE... [options]
       nodedots init --agents [LIST]
       nodedots mcp

check: compare a change with the code that depends on it

  --cwd PATH            Repository directory (default: current directory)
  --base REF            Base commit/ref (default: HEAD; direct comparison)
  --head REF            Compare committed snapshots instead of local files
  --staged              Analyze the index; ignore unstaged file contents
  --include-untracked   Include non-ignored untracked files in working-tree mode
  --format FORMAT       text, json, markdown, github, or agent (default: text)
  --fail-on LEVEL       none, high, medium, low (default: none / advisory)
  --require-full        Exit 3 for incomplete scope or withheld findings
  --env-example PATH    Repository-relative inventory (default: discover a standard root inventory)

context: show what files connect to before you change them (working tree)

  --changed             Every changed file, instead of FILE
  --max-items N         Longest list in text output (default: 25)
  --cwd PATH            Directory that FILE paths start from (default: current directory)
  --format FORMAT       text or json (default: text)
  --env-example PATH    Repository-relative inventory

init --agents: add setup files for coding agents; existing files are kept
  LIST                  claude, cursor, codex (default: the ones this repository uses)

mcp: serve context and check to a coding agent over standard input and output

  --help                Show usage
  --version             Show CLI version

Exit codes: 0 = policy passed; 1 = finding threshold reached;
            2 = input/runtime error; 3 = required coverage incomplete.
Reads Git/source locally. No upload, code execution, or fixes. Only init writes files.
`;
export function parseOptions(args: string[], cwd: string): Options {
    if (args[0] !== "check")
        throw new CliError("Use ‘nodedots check’ or ‘nodedots context FILE’. Run with --help for options.");
    const options: Options = { cwd, base: "HEAD", staged: false, includeUntracked: false, format: "text", failOn: "none", requireFull: false };
    const flags = new Set<string>();
    for (let i = 1; i < args.length; i++) {
        const flag = args[i];
        if (flags.has(flag))
            throw new CliError(`Repeated option: ${flag}`);
        flags.add(flag);
        if (["--staged", "--include-untracked", "--require-full"].includes(flag)) {
            if (flag === "--staged")
                options.staged = true;
            else if (flag === "--include-untracked")
                options.includeUntracked = true;
            else
                options.requireFull = true;
            continue;
        }
        if (!["--cwd", "--base", "--head", "--format", "--fail-on", "--env-example"].includes(flag))
            throw new CliError(`Unknown option: ${flag}`);
        const value = args[++i];
        if (!value || value.startsWith("--") || value.includes("\0"))
            throw new CliError(`Missing or invalid value for ${flag}.`);
        if (flag === "--cwd")
            options.cwd = value;
        else if (flag === "--base")
            options.base = value;
        else if (flag === "--head")
            options.head = value;
        else if (flag === "--env-example")
            options.envExample = value;
        else if (flag === "--format") {
            if (!["text", "json", "markdown", "github", "agent"].includes(value))
                throw new CliError("Format must be text, json, markdown, github, or agent.");
            options.format = value as Options["format"];
        }
        else {
            if (!["none", "high", "medium", "low"].includes(value))
                throw new CliError("Failure threshold must be none, high, medium, or low.");
            options.failOn = value as Options["failOn"];
        }
    }
    if (options.head && options.staged)
        throw new CliError("--head and --staged select different snapshots; choose one.");
    if (options.includeUntracked && (options.staged || options.head))
        throw new CliError("--include-untracked is only available for working-tree checks.");
    checkInventoryPath(options.envExample);
    return options;
}
function checkInventoryPath(path: string | undefined) {
    if (path !== undefined && (path.startsWith("/") || path.includes("\\") || path.split("/").some(p => p === "..") || /^[a-z]:/i.test(path)))
        throw new CliError("Environment inventory must be a repository-relative path.");
}
export type ContextOptions = {
    cwd: string;
    format: "text" | "json";
    envExample?: string;
    files: string[];
    changed: boolean;
    maxItems: number;
};
export const MAX_CONTEXT_FILES = 20;
export function parseContextOptions(args: string[], cwd: string): ContextOptions {
    const options: ContextOptions = { cwd, format: "text", files: [], changed: false, maxItems: 25 };
    const flags = new Set<string>();
    for (let i = 1; i < args.length; i++) {
        const arg = args[i];
        if (arg.includes("\0"))
            throw new CliError("Invalid file path.");
        // Everything after -- is a path, even when it starts with a dash.
        if (arg === "--") {
            options.files.push(...args.slice(i + 1));
            break;
        }
        if (!arg.startsWith("-")) {
            options.files.push(arg);
            continue;
        }
        if (!["--cwd", "--format", "--env-example", "--changed", "--max-items"].includes(arg))
            throw new CliError(`Unknown option for context: ${arg}`);
        if (flags.has(arg))
            throw new CliError(`Repeated option: ${arg}`);
        flags.add(arg);
        if (arg === "--changed") {
            options.changed = true;
            continue;
        }
        const value = args[++i];
        if (!value || value.startsWith("--") || value.includes("\0"))
            throw new CliError(`Missing or invalid value for ${arg}.`);
        if (arg === "--cwd")
            options.cwd = value;
        else if (arg === "--env-example")
            options.envExample = value;
        else if (arg === "--max-items") {
            if (!/^[1-9]\d{0,3}$/.test(value))
                throw new CliError("--max-items must be a number from 1 to 9999.");
            options.maxItems = Number(value);
        }
        else if (value === "text" || value === "json")
            options.format = value;
        else
            throw new CliError("Context format must be text or json.");
    }
    if (options.changed && options.files.length > 0)
        throw new CliError("Use --changed or name files, not both.");
    if (options.files.length === 0 && !options.changed)
        throw new CliError("Name at least one file, such as ‘nodedots context src/app.ts’.");
    if (options.files.length > MAX_CONTEXT_FILES)
        throw new CliError(`Name at most ${MAX_CONTEXT_FILES} files at a time.`);
    checkInventoryPath(options.envExample);
    return options;
}
/** `mcp` and `hook` take only a repository folder. */
export function parseCwd(args: string[], cwd: string): string {
    if (args.length === 0)
        return cwd;
    if (args.length !== 2 || args[0] !== "--cwd" || !args[1] || args[1].startsWith("--") || args[1].includes("\0"))
        throw new CliError("The only option here is --cwd PATH.");
    return args[1];
}
export const AGENTS = ["claude", "cursor", "codex"] as const;
export type Agent = typeof AGENTS[number];
export type InitOptions = {
    cwd: string;
    /** Null to use the agents the repository is already set up for. */
    agents: Agent[] | null;
};
export function parseInitOptions(args: string[], cwd: string): InitOptions {
    const options: InitOptions = { cwd, agents: null };
    let asked = false;
    for (let i = 1; i < args.length; i++) {
        const next = args[i + 1];
        const value = next !== undefined && !next.startsWith("--") ? next : undefined;
        if (args[i] === "--agents" && !asked) {
            asked = true;
            if (value !== undefined) {
                const names = value.split(",").map(name => name.trim());
                if (!names.every((name): name is Agent => (AGENTS as readonly string[]).includes(name)))
                    throw new CliError(`Agents must be ${AGENTS.join(", ")}, separated by commas.`);
                options.agents = [...new Set(names)];
                i++;
            }
        }
        else if (args[i] === "--cwd" && value !== undefined && !value.includes("\0")) {
            options.cwd = value;
            i++;
        }
        else
            throw new CliError(`Unknown, repeated, or incomplete option for init: ${args[i]}`);
    }
    if (!asked)
        throw new CliError("Use ‘nodedots init --agents’ to add setup files for coding agents.");
    return options;
}
