import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { run } from "@/cli/run";
import { exampleFiles } from "./example";

const saved = join(__dirname, "example-report.json");
let root: string;
const git = (...args: string[]) => execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", "-c", "user.name=Example", "-c", "user.email=example@example.invalid", ...args], { cwd: root, stdio: "pipe" });
function write(side: "base" | "head") {
  for (const file of exampleFiles) {
    const content = file[side];
    if (content === null) continue;
    mkdirSync(dirname(join(root, file.path)), { recursive: true });
    writeFileSync(join(root, file.path), content);
  }
  git("add", ".");
}
async function check(...args: string[]) {
  let out = "";
  const code = await run(["check", "--staged", ...args], root, text => { out += text; }, text => { throw new Error(text); });
  expect(code).toBe(0);
  return out;
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "nodedots-example-"));
  git("init");
  git("config", "core.autocrlf", "false");
  write("base");
  git("commit", "-m", "base");
  write("head");
}, 30000);
afterAll(() => rmSync(root, { recursive: true, force: true }));

it("shows what the CLI reports for the example change", async () => {
  // The commit ID depends on when the repository is made, so it is dropped.
  const output = (await check()).trimEnd().split("\n").filter(line => !line.startsWith("Base: "));
  const { report } = JSON.parse(await check("--format", "json"));
  const current = { output, report };
  if (process.env.UPDATE_EXAMPLE) writeFileSync(saved, `${JSON.stringify(current, null, 2)}\n`);
  expect(JSON.parse(readFileSync(saved, "utf8"))).toEqual(current);
}, 30000);
