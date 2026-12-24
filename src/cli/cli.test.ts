import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, renameSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { execFileSync } from "node:child_process";
import { snapshot } from "./git";
import { parseOptions } from "./options";
import { run } from "./run";
const roots: string[] = [];
function git(root: string, ...args: string[]) { return execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", ...args], { cwd: root, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim(); }
function put(root: string, path: string, content: string) { mkdirSync(join(root, path, ".."), { recursive: true }); writeFileSync(join(root, path), content); }
function repo() { const root = mkdtempSync(join(tmpdir(), "nodedots-cli-")); roots.push(root); git(root, "init"); git(root, "config", "user.email", "fixture@example.invalid"); git(root, "config", "user.name", "Fixture"); git(root, "config", "core.autocrlf", "false"); put(root, "src/app.ts", "export const version = 1;\n"); put(root, ".env.example", ""); git(root, "add", "."); git(root, "commit", "-m", "base"); return root; }
afterEach(() => { for (const root of roots.splice(0)) {
    if (resolve(root).startsWith(resolve(tmpdir()) + sep + "nodedots-cli-"))
        rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
} });
const options = (root: string, ...args: string[]) => parseOptions(["check", ...args], root);
async function command(root: string, ...args: string[]) { let out = "", err = ""; const code = await run(["check", ...args], root, s => out += s, s => err += s); return { code, out, err }; }
// Real Git subprocesses compete with the full suite on Windows.
describe("local Pre-flight snapshots", { timeout: 30000 }, () => {
    it("distinguishes staged from unstaged content", async () => { const root = repo(); put(root, "src/app.ts", "export const version = 2;\n"); git(root, "add", "."); put(root, "src/app.ts", "export const version = 3;\n"); expect((await snapshot(options(root, "--staged"))).input.changes[0].head).toContain("= 2"); expect((await snapshot(options(root))).input.changes[0].head).toContain("= 3"); });
    it("reads committed snapshots despite dirty local files", async () => { const root = repo(); put(root, "src/app.ts", "export const version = 2;\n"); git(root, "add", "."); git(root, "commit", "-m", "head"); put(root, "src/app.ts", "export const version = 9;\n"); const result = await snapshot(options(root, "--base", "HEAD~1", "--head", "HEAD")); expect(result.input.changes[0].base).toContain("= 1"); expect(result.input.changes[0].head).toContain("= 2"); expect(result.metadata.mode).toBe("commits"); });
    it("includes untracked files only when requested and ignores ignored files", async () => { const root = repo(); put(root, "new file.ts", "export const extra = 1;\n"); put(root, ".gitignore", "ignored.ts\n"); put(root, "ignored.ts", "export const hidden = 1;\n"); expect((await snapshot(options(root))).metadata.selectedChanges).toBe(0); const result = await snapshot(options(root, "--include-untracked")); expect(result.input.changes.map(c => c.path)).toContain("new file.ts"); expect(result.input.changes.map(c => c.path)).not.toContain("ignored.ts"); });
    it("preserves deletions and staged additions", async () => { const root = repo(); rmSync(join(root, "src/app.ts")); put(root, "src/added.ts", "export const added = true;\n"); git(root, "add", "."); const changes = (await snapshot(options(root, "--staged"))).input.changes; expect(changes.find(c => c.path === "src/app.ts")?.head).toBeNull(); expect(changes.find(c => c.path === "src/added.ts")?.base).toBeNull(); });
    it.each(["mts", "cts"])("includes .%s sources and tests in a staged check", async (ext) => {
        const root = repo();
        const path = `src/target.${ext}`;
        put(root, path, "export const value = 2;\n");
        git(root, "add", path);
        const withoutTest = await command(root, "--staged", "--format", "json");
        expect(withoutTest.code).toBe(0);
        expect(JSON.parse(withoutTest.out).report.untested.map((f: { evidence: { path: string }[] }) => f.evidence[0]?.path)).toContain(path);

        const testPath = `src/regression.test.${ext}`;
        put(root, testPath, 'import { value } from "./target";\n');
        git(root, "add", testPath);
        const withTest = await command(root, "--staged", "--format", "json");
        expect(withTest.code).toBe(0);
        expect(JSON.parse(withTest.out).report.untested).toHaveLength(0);
    });
    it.each([["working tree", []], ["index", ["--staged"]]])("follows import aliases from tsconfig and package.json in the %s", async (_name, flags) => {
        const root = repo();
        put(root, "tsconfig.json", '{"compilerOptions":{"paths":{"~/*":["./lib/*"]}}}');
        put(root, "package.json", '{"name":"fixture","imports":{"#lib/*":"./lib/*"}}');
        put(root, "lib/pay.ts", "export const pay = 1;\nexport const refund = 2;\n");
        put(root, "src/a.ts", 'import { pay } from "~/pay";\nexport const a = pay;\n');
        put(root, "src/b.ts", 'import { refund } from "#lib/pay";\nexport const b = refund;\n');
        git(root, "add", ".");
        git(root, "commit", "-m", "aliases");
        put(root, "lib/pay.ts", "export const charge = 1;\n");
        git(root, "add", ".");
        const { report } = JSON.parse((await command(root, ...flags, "--format", "json")).out);
        const broken = report.missing.filter((f: { ruleId: string }) => f.ruleId === "EXPORT_BREAKAGE_001");
        expect(broken.flatMap((f: { evidence: { path: string }[] }) => f.evidence.map(e => e.path))).toEqual(expect.arrayContaining(["src/a.ts", "src/b.ts"]));
        expect(report.unknown).toEqual([]);
        expect(report.coverage.completeness).toBe("full");
    });
    it("still reports a changed config file as unchecked", async () => {
        const root = repo();
        put(root, "package.json", '{"name":"fixture","private":true}');
        const { report } = JSON.parse((await command(root, "--include-untracked", "--format", "json")).out);
        expect(report.coverage.completeness).toBe("unsupported");
        expect(report.coverage.skippedFiles.map((f: { path: string }) => f.path)).toEqual(["package.json"]);
    });
    it("does not count identical files with refreshed timestamps as changes", async () => { const root = repo(); put(root, "src/app.ts", "export const version = 1;\n"); expect((await snapshot(options(root))).metadata.selectedChanges).toBe(0); });
    it("does not read private configuration even when selected as env inventory", async () => { const root = repo(); put(root, ".env.local", "SECRET=never-output-this\n"); put(root, "secret.pem", "never-output-this"); const result = await snapshot(options(root, "--include-untracked", "--env-example", ".env.local")); expect(result.input.changes).toHaveLength(0); expect(result.input.retrievalNotes?.skipped).toHaveLength(2); expect(JSON.stringify(result)).not.toContain("never-output-this"); });
    it("reports unsupported changed files as incomplete", async () => { const root = repo(); put(root, "service.py", "print('hello')\n"); const result = await command(root, "--include-untracked", "--require-full", "--format", "json"); expect(result.code).toBe(3); expect(JSON.parse(result.out).report.coverage.completeness).toBe("unsupported"); });
    it("reports oversized source rather than inventing a deletion", async () => { const root = repo(); put(root, "src/app.ts", "x".repeat(1000001)); const result = await snapshot(options(root)); expect(result.input.changes).toHaveLength(0); expect(result.input.retrievalNotes?.skipped[0].reason).toContain("1 MB"); });
    it("handles spaces and Unicode in Git inventories", async () => { const root = repo(); put(root, "src/hello world é.ts", "export const greeting = true;\n"); git(root, "add", "."); expect((await snapshot(options(root, "--staged"))).input.changes[0].path).toBe("src/hello world é.ts"); });
    it("never invokes repository clean filters", async () => { const root = repo(); put(root, ".gitattributes", "*.ts filter=probe\n"); git(root, "config", "filter.probe.clean", "echo invoked > filter-invoked.txt"); put(root, "src/app.ts", "export const version = 2;\n"); await snapshot(options(root)); expect(existsSync(join(root, "filter-invoked.txt"))).toBe(false); });
    it("rejects linked parent directories without reading their content", async () => { const root = repo(); renameSync(join(root, "src"), join(root, "original")); put(root, "outside/app.ts", "export const secret = 'external-marker';\n"); symlinkSync(join(root, "outside"), join(root, "src"), process.platform === "win32" ? "junction" : "dir"); const result = await snapshot(options(root)); expect(result.input.retrievalNotes?.skipped.some(s => s.reason.includes("linked directory"))).toBe(true); expect(JSON.stringify(result)).not.toContain("external-marker"); });
    it("rejects unresolved index conflicts", async () => { const root = repo(); git(root, "checkout", "-b", "other"); put(root, "src/app.ts", "export const version = 2;\n"); git(root, "add", "."); git(root, "commit", "-m", "other"); git(root, "checkout", "-"); put(root, "src/app.ts", "export const version = 3;\n"); git(root, "add", "."); git(root, "commit", "-m", "main"); try {
        git(root, "merge", "other");
    }
    catch { } const result = await command(root, "--staged"); expect(result.code).toBe(2); expect(result.err).toContain("Resolve merge conflicts"); });
    it("creates engine findings and optional finding gates", async () => { const root = repo(); put(root, "src/app.ts", "export const token = process.env.NEW_TOKEN;\n"); const result = await command(root, "--format", "json", "--fail-on", "low"); const json = JSON.parse(result.out); expect(json.report.missing.length).toBeGreaterThan(0); expect(result.code).toBe(1); expect(json.advisory).toBe(true); expect((await command(root)).code).toBe(0); });
    it.each([".env.template", ".env.local.example", ".env.defaults"])(
        "checks a staged environment reference against %s without an explicit flag",
        async (inventory) => {
            const root = repo();
            git(root, "mv", ".env.example", inventory);
            put(root, "src/app.ts", "export const value = process.env.FIXTURE_NEW_KEY;\n");
            git(root, "add", "src/app.ts");
            const { code, out } = await command(root, "--staged", "--format", "json");
            const report = JSON.parse(out).report;
            expect(code).toBe(0);
            expect(report.missing).toContainEqual(expect.objectContaining({
                ruleId: "ENV_EXAMPLE_001",
                evidence: expect.arrayContaining([expect.objectContaining({ path: inventory })]),
            }));
        },
    );
    it("tells a coding agent what to fix, and what was left out", async () => {
        const root = repo();
        const before = await command(root, "--format", "agent");
        expect(before.out).toMatch(/^STATUS nothing checked/);
        put(root, "src/new.ts", "export const value = process.env.FIXTURE_NEW_KEY;\n");
        expect((await command(root, "--format", "agent")).out).toContain("add --include-untracked");
        const checked = await command(root, "--include-untracked", "--format", "agent", "--fail-on", "medium");
        expect(checked.code).toBe(1);
        expect(checked.out).toContain("do: add FIXTURE_NEW_KEY= to .env.example");
        expect(checked.out).toContain("Exit 1: --fail-on medium.");
    });
    it("returns a safe runtime error for missing refs", async () => { const root = repo(); const result = await command(root, "--base", "missing-reference"); expect(result.code).toBe(2); expect(result.out).toBe(""); expect(result.err).toContain("local object availability"); });
    it("rejects incompatible modes and external inventory paths", () => { expect(() => options(".", "--head", "HEAD", "--staged")).toThrow(); expect(() => options(".", "--staged", "--include-untracked")).toThrow(); expect(() => options(".", "--env-example", "../secret")).toThrow(); expect(() => options(".", "--format", "xml")).toThrow(); });
});
