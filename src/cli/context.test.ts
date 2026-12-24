import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { run } from "./run";

let root: string;
const git = (...args: string[]) => execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", ...args], { cwd: root, stdio: "pipe" });
function put(path: string, content: string) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}
async function context(args: string[], cwd = root) {
  let out = "", err = "";
  const code = await run(["context", ...args], cwd, (text) => { out += text; }, (text) => { err += text; });
  return { code, out, err };
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "nodedots-context-"));
  git("init");
  put("lib/auth.ts", "export const getSession = () => process.env.SESSION_KEY;\n");
  put("lib/index.ts", 'export * from "./auth";\n');
  put("app/page.tsx", 'import { getSession } from "../lib";\n');
  put("lib/auth.test.ts", 'import { getSession } from "./auth";\n');
  put(".env.example", "OTHER=\n");
  put(".gitignore", "ignored.ts\n");
  git("add", ".");
  git("commit", "-m", "base");
  // Not committed or staged: an agent's own new and edited files count.
  put("app/new.ts", 'import { getSession } from "../lib/auth";\n');
  put("ignored.ts", 'import { getSession } from "./lib/auth";\n');
  put("notes.md", "notes\n");
}, 30000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("nodedots context", { timeout: 30000 }, () => {
  it("shows what a file connects to, new files included", async () => {
    const { code, out } = await context(["lib/auth.ts"]);
    expect(code).toBe(0);
    expect(out).toMatchInlineSnapshot(`
      "lib/auth.ts
        exports     getSession (line 1)
        imported by 3 files
          app/new.ts:1  getSession
          app/page.tsx:1  getSession  (via lib/index.ts)
          lib/index.ts:1  re-exports the whole module
        tests       lib/auth.test.ts
        env         SESSION_KEY (line 1, not in .env.example)
        boundary    auth: review session and access checks after changing this file

      NOTE Found by reading imports and URLs in the code. Uses that only exist at runtime are not shown.
      "
    `);
  });

  it("accepts paths from the current folder, the repository root, and absolute paths", async () => {
    const lib = join(root, "lib");
    for (const file of ["auth.ts", "./auth.ts", "../lib/auth.ts", "lib/auth.ts", join(root, "lib", "auth.ts")])
      expect((await context([file], lib)).out.split("\n")[0]).toBe("lib/auth.ts");
  });

  it("prints JSON for several files", async () => {
    const result = JSON.parse((await context(["lib/auth.ts", "app/page.tsx", "--format", "json"])).out);
    expect(result).toMatchObject({ schemaVersion: 1, truncated: false, unread: [] });
    expect(result.files.map((file: { path: string }) => file.path)).toEqual(["lib/auth.ts", "app/page.tsx"]);
  });

  it("explains a file it cannot describe, and prints nothing else", async () => {
    const cases: [string[], RegExp][] = [
      [["missing.ts"], /missing\.ts was not found/],
      [["ignored.ts"], /Git ignores it/],
      [["notes.md"], /not supported/],
      [["../outside.ts"], /outside this repository/],
      [[], /Name at least one file/],
      [["lib/auth.ts", "--staged"], /Unknown option for context: --staged/],
      [["lib/auth.ts", "--format", "agent"], /text or json/],
      [Array(21).fill("lib/auth.ts"), /at most 20/],
    ];
    for (const [args, message] of cases) {
      const { code, out, err } = await context(args);
      expect([code, out]).toEqual([2, ""]);
      expect(err).toMatch(message);
    }
  });

  it("says when source files were not read, and keeps long lists short", async () => {
    put("big.ts", `// ${"x".repeat(1_000_001)}`);
    for (let index = 0; index < 30; index += 1) put(`many/${index}.ts`, 'import { getSession } from "../lib/auth";\n');
    const { out } = await context(["lib/auth.ts"]);
    expect(out).toContain("PARTIAL 1 source file was not read: big.ts.");
    expect(out).toMatch(/and \d+ more; use --format json/);
    expect(JSON.parse((await context(["lib/auth.ts", "--format", "json"])).out).files[0].importedBy).toHaveLength(33);
  });
});
