import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hook } from "./hook";
import { createServer } from "./mcp";
import { run } from "./run";

let root: string;
const git = (...args: string[]) => execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", ...args], { cwd: root, stdio: "pipe" });
const read = (path: string) => readFileSync(join(root, path), "utf8");
function put(path: string, content: string) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}
async function command(...args: string[]) {
  let out = "", err = "";
  const code = await run(args, root, (text) => { out += text; }, (text) => { err += text; });
  return { code, out, err };
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "nodedots-agents-"));
  git("init");
  put("src/pay.ts", "export const pay = 1;\n");
  put("src/cart.ts", 'import { pay } from "./pay";\nexport const total = pay;\n');
  git("add", ".");
  git("commit", "-m", "base");
}, 30000);
afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

const breakIt = () => put("src/pay.ts", "export const charge = 1;\n");
const meta = (version = "2026-07-28") => ({ _meta: { "io.modelcontextprotocol/protocolVersion": version, "io.modelcontextprotocol/clientCapabilities": {} } });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Reply = any;

describe("MCP server", { timeout: 30000 }, () => {
  const connect = () => {
    const handle = createServer(root, "1.2.3");
    let id = 0;
    return async (method: string, params: object = {}): Promise<Reply> => handle(JSON.stringify({ jsonrpc: "2.0", id: (id += 1), method, params }));
  };

  it("serves the stateless protocol without a handshake", async () => {
    const send = connect();
    expect((await send("server/discover", meta())).result).toMatchObject({ resultType: "complete", supportedVersions: ["2026-07-28"], capabilities: { tools: {} } });
    const list = (await send("tools/list", meta())).result;
    expect(list.tools.map((tool: { name: string }) => tool.name)).toEqual(["nodedots_context", "nodedots_check"]);
    expect(list).toMatchObject({ resultType: "complete", cacheScope: "public" });
    breakIt();
    const checked = (await send("tools/call", { ...meta(), name: "nodedots_check", arguments: {} })).result;
    expect(checked.isError).toBe(false);
    expect(checked.content[0].text).toContain("FIX high EXPORT_BREAKAGE_001");
    expect(checked._meta["io.modelcontextprotocol/serverInfo"]).toEqual({ name: "nodedots", version: "1.2.3" });
  });

  it("serves earlier versions after initialize", async () => {
    const send = connect();
    expect((await send("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } })).result).toMatchObject({ protocolVersion: "2025-06-18", serverInfo: { name: "nodedots" } });
    expect((await send("ping")).result).toEqual({});
    expect((await send("tools/list")).result.tools).toHaveLength(2);
    const result = (await send("tools/call", { name: "nodedots_context", arguments: { paths: ["src/pay.ts"] } })).result;
    expect(result.content[0].text).toContain("src/cart.ts:1  pay");
    expect(result).not.toHaveProperty("resultType");
    expect((await connect()("initialize", { protocolVersion: "1999-01-01" })).result.protocolVersion).toBe("2025-11-25");
  });

  it("answers protocol mistakes with the right error, and notifications with nothing", async () => {
    const send = connect(), raw = createServer(root, "1");
    expect((await send("tools/list")).error.code).toBe(-32602);
    expect((await send("tools/list", meta("2030-01-01"))).error).toMatchObject({ code: -32022, data: { supported: ["2026-07-28"], requested: "2030-01-01" } });
    expect((await send("resources/list", meta())).error.code).toBe(-32601);
    expect((await send("tools/call", { ...meta(), name: "rm" })).error.code).toBe(-32602);
    expect(await raw("{nope")).toMatchObject({ id: null, error: { code: -32700 } });
    expect(await raw("[]")).toMatchObject({ id: null, error: { code: -32600 } });
    expect(await raw('{"jsonrpc":"2.0","method":"notifications/initialized"}')).toBeNull();
  });

  it("reports bad tool input to the agent, and never passes it on as an option", async () => {
    const send = connect();
    const call = async (name: string, args: object) => (await send("tools/call", { ...meta(), name, arguments: args })).result;
    for (const [name, args, message] of [
      ["nodedots_context", { paths: [] }, /list of file paths/],
      ["nodedots_context", { paths: ["../../etc/passwd.ts"] }, /outside this repository/],
      ["nodedots_context", { paths: ["--cwd", "/"] }, /not supported/],
      ["nodedots_context", { paths: ["src/pay.ts"], cwd: "/" }, /Unknown argument: cwd/],
      ["nodedots_check", { base: "--upload-pack=x" }, /must be a commit/],
      ["nodedots_check", { base: "missing-ref" }, /could not|failed/i],
      ["nodedots_check", { staged: "yes" }, /true or false/],
    ] as const) {
      const result = await call(name, args);
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toMatch(message);
    }
  });
});

describe("Claude Code Stop hook", { timeout: 30000 }, () => {
  const stop = (event: object | string) => hook(Readable.from([typeof event === "string" ? event : JSON.stringify(event)]), root);

  it("hands a broken import back once", async () => {
    breakIt();
    const output = JSON.parse(await stop({ cwd: join(root, "src"), stop_hook_active: false }));
    expect(output.decision).toBe("block");
    expect(output.reason).toContain("at src/cart.ts:1");
    expect(await stop({ cwd: root, stop_hook_active: true })).toBe("");
  });

  it("lets the agent stop for anything less, and when the check cannot run", async () => {
    expect(await stop({ cwd: root })).toBe("");
    // A REVIEW and a medium FIX.
    put("src/auth.ts", "export const auth = () => 1;\n");
    expect((await command("check", "--include-untracked", "--format", "agent")).out).toMatch(/1 to fix, 1 to review/);
    expect(await stop({ cwd: root })).toBe("");
    breakIt();
    expect(await stop({ cwd: tmpdir() })).toBe("");
    expect(await stop("not json")).toBe("");
  });
});

describe("findings from before the change", { timeout: 30000 }, () => {
  const agent = async () => (await command("check", "--include-untracked", "--format", "agent")).out;
  const stop = () => hook(Readable.from([JSON.stringify({ cwd: root })]), root);
  const commit = () => { git("add", "."); git("commit", "-m", "next"); };

  it("leaves them out for agents, says so, and keeps them elsewhere", async () => {
    put("app/api/orders/route.ts", "export async function GET() {}\n");
    put("client/orders.ts", 'export const place = () => fetch("/api/orders", { method: "POST" });\n');
    commit();
    put("src/pay.ts", "// Lines move.\nexport const pay = 1;\n");
    const out = await agent();
    expect(out).not.toContain("API_METHOD_001");
    expect(out).toContain("NOTE 1 finding was there before this change and is left out.");
    expect(await stop()).toBe("");
    expect((await command("check")).out).toContain("POST /api/orders is not handled by the route");
  });

  it("does not let many older findings hide a new one", async () => {
    put("app/api/orders/route.ts", "export async function GET() {}\n");
    for (let i = 10; i < 40; i++) put(`client/old${i}.ts`, 'export const place = () => fetch("/api/orders", { method: "POST" });\n');
    commit();
    rmSync(join(root, "client/old10.ts"));
    put("client/zz-new.ts", 'export const drop = () => fetch("/api/orders", { method: "DELETE" });\n');
    const out = await agent();
    expect(out.match(/API_METHOD_001/g)).toHaveLength(1);
    expect(out).toContain("DELETE /api/orders");
    expect(out).toContain("NOTE 29 findings were there");
    // More new findings than fit are counted.
    for (let i = 10; i < 40; i++) put(`client/new${i}.ts`, 'export const drop = () => fetch("/api/orders", { method: "DELETE" });\n');
    const many = await agent();
    expect(many.match(/^FIX/gm)).toHaveLength(20);
    expect(many).toMatch(/\d+ more findings not shown/);
  });

  it("still reports a caller that did not change when its route does", async () => {
    put("app/api/orders/route.ts", "export async function GET() {}\n");
    put("client/orders.ts", 'export const list = () => fetch("/api/orders", { method: "GET" });\n');
    commit();
    put("app/api/orders/route.ts", "export async function PUT() {}\n");
    expect(await agent()).toContain("FIX high API_METHOD_001");
    expect(await stop()).toContain("GET /api/orders");
    rmSync(join(root, "app/api/orders/route.ts"));
    expect(await agent()).toContain("FIX medium API_ROUTE_001");
  });
});

describe("nodedots init --agents", { timeout: 30000 }, () => {
  it("adds AGENTS.md when it finds no agent, and does nothing the second time", async () => {
    expect((await command("init", "--agents")).out).toContain("created  AGENTS.md");
    const written = read("AGENTS.md");
    expect((await command("init", "--agents")).out).toContain("kept     AGENTS.md (already mentions nodedots)");
    expect(read("AGENTS.md")).toBe(written);
  });

  it("sets up the agents in use, from a subfolder too", async () => {
    put("CLAUDE.md", "Be kind.\n");
    put(".cursor/rules/mine.mdc", "mine\n");
    const { out } = await command("init", "--agents", "--cwd", join(root, "src"));
    for (const path of [".mcp.json", ".claude/settings.json", ".claude/skills/nodedots/SKILL.md", ".cursor/mcp.json", ".cursor/rules/nodedots.mdc"]) {
      expect(out).toContain(`created  ${path}`);
      expect(existsSync(join(root, path))).toBe(true);
    }
    expect(existsSync(join(root, "AGENTS.md"))).toBe(false);
    expect(read("CLAUDE.md")).toBe("Be kind.\n");
  });

  it("never changes a file you have, and prints what to add", async () => {
    put(".mcp.json", '{"mcpServers":{"mine":{}}}');
    const { code, out } = await command("init", "--agents", "claude");
    expect(code).toBe(0);
    expect(read(".mcp.json")).toBe('{"mcpServers":{"mine":{}}}');
    expect(out).toContain("kept     .mcp.json (yours; add the part below)");
    expect(out).toContain("Add to .mcp.json:\n\n{");
  });

  it.skipIf(process.platform === "win32")("does not write through a folder that links outside the repository", async () => {
    const outside = mkdtempSync(join(tmpdir(), "nodedots-outside-"));
    symlinkSync(outside, join(root, ".cursor"));
    const { code, err } = await command("init", "--agents", "cursor");
    expect(code).toBe(2);
    expect(err).toContain("links outside this repository");
    expect(existsSync(join(outside, "mcp.json"))).toBe(false);
    rmSync(outside, { recursive: true });
  });

  it("explains bad options", async () => {
    expect((await command("init")).err).toContain("init --agents");
    expect((await command("init", "--agents", "vim")).err).toContain("claude, cursor, codex");
    expect((await command("hook")).err).toContain("hook stop");
    expect((await command("mcp", "--port", "1")).err).toContain("--cwd");
  });
});

describe("nodedots context --changed", { timeout: 30000 }, () => {
  it("covers changed files, and shortens lists on request", async () => {
    expect((await command("context", "--changed")).out).toBe("No changed JavaScript or TypeScript files.\n");
    breakIt();
    put("src/new.ts", 'import * as pay from "./pay";\n');
    const { out } = await command("context", "--changed", "--max-items", "1");
    expect(out).toMatch(/^src\/new\.ts$/m);
    expect(out).toMatch(/^src\/pay\.ts$/m);
    expect(out).toContain("and 1 more; raise --max-items to see them");
    expect((await command("context", "--changed", "src/pay.ts")).err).toContain("not both");
    expect((await command("context", "src/pay.ts", "--max-items", "0")).code).toBe(2);
  });
});
