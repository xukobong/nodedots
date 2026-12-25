import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

export const EVAL = import.meta.dirname;
/** Outside this repository, so an agent under test cannot come across it. */
export const WORK = process.env.EVAL_WORK_DIR || join(tmpdir(), "trellis-work");

export function parseBundle(text) {
  return text.split(/^=== /m).slice(1).map((part) => {
    const end = part.indexOf("\n");
    return { path: part.slice(0, end), content: part.slice(end + 1) };
  });
}
const files = parseBundle(readFileSync(join(EVAL, "shop.txt"), "utf8"));

const git = (cwd, ...args) => execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", "-c", "user.name=Trellis", "-c", "user.email=dev@trellis.example", ...args], { cwd, encoding: "utf8", maxBuffer: 1e8 });

/** Install the app's three development packages once, and share them. */
export function installPackages() {
  const deps = join(WORK, "packages");
  if (existsSync(join(deps, "node_modules/vitest"))) return;
  mkdirSync(deps, { recursive: true });
  writeFileSync(join(deps, "package.json"), files.find((file) => file.path === "package.json").content);
  execFileSync("npm", ["install", "--no-audit", "--no-fund", "--ignore-scripts", "--legacy-peer-deps"], { cwd: deps, stdio: "inherit" });
}

/** A fresh copy of the app. `setup` adds files before the first commit. */
export function createWorkspace(name, setup = () => {}) {
  const root = resolve(WORK, name);
  rmSync(root, { recursive: true, force: true });
  for (const { path, content } of files) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  symlinkSync(join(WORK, "packages/node_modules"), join(root, "node_modules"));
  git(root, "init", "-q", "-b", "main");
  setup(root);
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "Trellis");
  git(root, "tag", "start");
  return root;
}

export const diff = (root) => {
  git(root, "add", "-A");
  return git(root, "diff", "--cached", "start");
};

/** Small helpers the reference answers are written with. */
export function editor(root) {
  const at = (path) => join(root, path);
  return {
    sub(path, from, to) {
      const before = readFileSync(at(path), "utf8");
      const after = before.replaceAll(from, to);
      if (after === before) throw new Error(`Nothing to replace in ${path}: ${from}`);
      writeFileSync(at(path), after);
    },
    write(path, content) {
      mkdirSync(dirname(at(path)), { recursive: true });
      writeFileSync(at(path), content);
    },
    move(from, to) {
      mkdirSync(dirname(at(to)), { recursive: true });
      renameSync(at(from), at(to));
    },
    remove(path) {
      rmSync(at(path));
    },
  };
}
