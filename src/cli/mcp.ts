import { createInterface } from "node:readline";
import { AGENT_INSTRUCTIONS } from "./agent-files";
import { MAX_CONTEXT_FILES } from "./options";
import { run } from "./run";

/**
 * A Model Context Protocol server over standard input and output, with the
 * `context` and `check` commands as read-only tools. It serves the stateless
 * 2026-07-28 protocol, and earlier versions that open with `initialize`.
 * https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning
 */
const MODERN = "2026-07-28";
const LEGACY = ["2025-11-25", "2025-06-18", "2024-11-05"];
const META = "io.modelcontextprotocol/";
const PARSE_ERROR = -32700, INVALID_REQUEST = -32600, UNKNOWN_METHOD = -32601, INVALID_PARAMS = -32602, UNSUPPORTED_VERSION = -32022;

type Json = Record<string, unknown>;
class RpcError extends Error {
    constructor(readonly code: number, message: string, readonly data?: unknown) { super(message); }
}

const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const TOOLS = [
    {
        name: "nodedots_context",
        title: "What a file connects to",
        description: "Call this before you edit a JavaScript or TypeScript file that other code may use. For each file it lists the exports, every file that imports them and the names used, tests, callers of an API route, and environment names. Read the importers that use what you are changing. An 'unknown' line is a use it could not trace: search for those yourself.",
        inputSchema: {
            type: "object",
            properties: {
                paths: { type: "array", items: { type: "string", minLength: 1 }, minItems: 1, maxItems: MAX_CONTEXT_FILES, description: "Files to describe, from the repository root or absolute." },
                maxItems: { type: "integer", minimum: 1, maximum: 9999, description: "Longest list to print per section. Default 25." },
            },
            required: ["paths"],
            additionalProperties: false,
        },
        annotations,
    },
    {
        name: "nodedots_check",
        title: "What a change broke",
        description: "Call this before you say a code change is done. It compares the working tree, new files included, with a commit and lists what the change broke. Fix every FIX and call it again until none remain. Tell the user about every REVIEW. Do not act on UNKNOWN or SKIPPED. If a FIX is wrong, leave the code as it is and say why. A clean result is advisory: still run the tests.",
        inputSchema: {
            type: "object",
            properties: {
                base: { type: "string", minLength: 1, description: "Commit to compare with. Default HEAD. After committing, use the commit you started from." },
                staged: { type: "boolean", description: "Check only what is staged. Default false." },
            },
            additionalProperties: false,
        },
        annotations,
    },
];

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);

/** The command a tool call stands for. Values that look like options are refused. */
function command(name: unknown, input: unknown): string[] {
    const args = input === undefined ? {} : input;
    const tool = TOOLS.find(item => item.name === name);
    if (tool === undefined)
        throw new RpcError(INVALID_PARAMS, `Unknown tool: ${String(name)}`);
    if (!isObject(args))
        throw new RpcError(INVALID_PARAMS, "Tool arguments must be an object.");
    const extra = Object.keys(args).find(key => !(key in tool.inputSchema.properties));
    if (extra !== undefined)
        throw new Error(`Unknown argument: ${extra}.`);
    if (name === "nodedots_context") {
        const { paths, maxItems } = args;
        if (!Array.isArray(paths) || paths.length === 0 || !paths.every(path => typeof path === "string" && path !== ""))
            throw new Error("paths must be a list of file paths.");
        if (maxItems !== undefined && !Number.isInteger(maxItems))
            throw new Error("maxItems must be a whole number.");
        return ["context", ...(maxItems === undefined ? [] : ["--max-items", String(maxItems)]), "--", ...paths as string[]];
    }
    const { base, staged } = args;
    if (base !== undefined && (typeof base !== "string" || base === "" || base.startsWith("-")))
        throw new Error("base must be a commit, branch, or tag.");
    if (staged !== undefined && typeof staged !== "boolean")
        throw new Error("staged must be true or false.");
    return ["check", "--format", "agent", staged ? "--staged" : "--include-untracked", ...(base === undefined ? [] : ["--base", base])];
}

export function createServer(cwd: string, version: string) {
    let initialized = false;
    const serverInfo = { name: "nodedots", version };

    const callTool = async (params: Json) => {
        let out = "", err = "", failed = false;
        try {
            failed = await run(command(params.name, params.arguments), cwd, text => { out += text; }, text => { err += text; }) === 2;
        }
        catch (error) {
            if (error instanceof RpcError)
                throw error;
            failed = true;
            err = (error as Error).message;
        }
        return { content: [{ type: "text", text: (failed ? err : out).trimEnd() }], isError: failed };
    };

    const answer = async (method: string, params: Json): Promise<Json> => {
        if (method === "initialize") {
            initialized = true;
            const wanted = params.protocolVersion;
            return { protocolVersion: typeof wanted === "string" && LEGACY.includes(wanted) ? wanted : LEGACY[0], capabilities: { tools: {} }, serverInfo, instructions: AGENT_INSTRUCTIONS };
        }
        const meta = isObject(params._meta) ? params._meta : {};
        const requested = meta[`${META}protocolVersion`];
        const modern = requested !== undefined || !initialized;
        if (modern) {
            if (typeof requested !== "string")
                throw new RpcError(INVALID_PARAMS, `Missing ${META}protocolVersion in _meta. Send it, or open with initialize.`);
            if (requested !== MODERN)
                throw new RpcError(UNSUPPORTED_VERSION, "Unsupported protocol version", { supported: [MODERN], requested });
            if (!isObject(meta[`${META}clientCapabilities`]))
                throw new RpcError(INVALID_PARAMS, `Missing ${META}clientCapabilities in _meta.`);
        }
        const complete = (result: Json, cache = false) => modern ? { resultType: "complete", ...result, ...(cache ? { ttlMs: 3_600_000, cacheScope: "public" } : {}), _meta: { [`${META}serverInfo`]: serverInfo } } : result;
        if (method === "server/discover" && modern)
            return complete({ supportedVersions: [MODERN], capabilities: { tools: {} }, instructions: AGENT_INSTRUCTIONS }, true);
        if (method === "ping" && !modern)
            return {};
        if (method === "tools/list")
            return complete({ tools: TOOLS }, true);
        if (method === "tools/call")
            return complete(await callTool(params));
        throw new RpcError(UNKNOWN_METHOD, `Unknown method: ${method}`);
    };

    /** One line in, at most one message out. Notifications get no answer. */
    return async (line: string): Promise<Json | null> => {
        let id: unknown = null;
        try {
            let message: unknown;
            try {
                message = JSON.parse(line);
            }
            catch {
                throw new RpcError(PARSE_ERROR, "Parse error");
            }
            if (!isObject(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string")
                throw new RpcError(INVALID_REQUEST, "Invalid request");
            if (message.id === undefined)
                return null;
            if (typeof message.id !== "string" && typeof message.id !== "number")
                throw new RpcError(INVALID_REQUEST, "Invalid request");
            id = message.id;
            return { jsonrpc: "2.0", id, result: await answer(message.method, isObject(message.params) ? message.params : {}) };
        }
        catch (error) {
            const known = error instanceof RpcError ? error : new RpcError(-32603, "Internal error");
            return { jsonrpc: "2.0", id, error: { code: known.code, message: known.message, ...(known.data === undefined ? {} : { data: known.data }) } };
        }
    };
}

/** Answer requests in order until the client closes standard input. */
export async function serve(cwd: string, version: string, stdout: (text: string) => void) {
    const handle = createServer(cwd, version);
    for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
        if (line.trim() === "")
            continue;
        const response = await handle(line);
        if (response !== null)
            stdout(`${JSON.stringify(response)}\n`);
    }
}
