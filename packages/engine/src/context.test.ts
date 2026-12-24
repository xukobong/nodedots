import { describe, expect, it } from "vitest";
import { fileContext } from "./context";

const context = (files: Record<string, string>, path: string) =>
  fileContext({ files: Object.entries(files).map(([name, content]) => ({ path: name, content })) }, [path])[0];
const uses = (files: Record<string, string>, path: string) =>
  context(files, path).importedBy.map((item) => `${item.path} ${item.names.join(",")}${item.via ? ` via ${item.via}` : ""}`);

const auth = "export function getSession() {}\nexport const COOKIE = 'c';\nexport interface Session { id: string }\nexport default getSession;\n";

describe("file context", () => {
  it("lists exports, importers, tests, environment names, and the auth boundary", () => {
    const result = context({
      "lib/auth.ts": `${auth}const key = process.env.KEY; const ttl = process.env.TTL; console.log(process.env.KEY);\n`,
      "app/page.tsx": 'import session, { getSession as read } from "../lib/auth";\n',
      "lib/auth.test.ts": 'import { COOKIE } from "./auth";\n',
      ".env.example": "KEY=\n",
    }, "lib/auth.ts");
    expect(result.exports.map((item) => `${item.name}:${item.line}:${item.kind}`)).toEqual(["getSession:1:value", "COOKIE:2:value", "Session:3:type", "default:4:value"]);
    expect(result.importedBy).toEqual([{ path: "app/page.tsx", line: 1, names: ["default", "getSession"], reexports: false }]);
    expect(result.tests).toEqual([{ path: "lib/auth.test.ts", match: "import" }]);
    expect(result.env).toEqual([{ name: "KEY", line: 5, inInventory: true }, { name: "TTL", line: 5, inInventory: false }]);
    expect(result.boundary).toBe("auth");
    expect(result.unknown).toEqual([]);
  });

  it("follows names through renamed and star re-exports", () => {
    const files = {
      "lib/auth.ts": auth,
      "lib/named.ts": 'export { getSession as current } from "./auth";\n',
      "lib/index.ts": 'export * from "./named";\nexport * from "./other";\n',
      "lib/other.ts": "export const other = 1;\n",
      "a.ts": 'import { current } from "./lib";\n',
      "b.ts": 'import { other } from "./lib";\n',
      "c.ts": 'import * as lib from "./lib";\n',
      "d.ts": 'const { current } = require("./lib");\n',
      "e.ts": 'const lazy = () => import("./lib/auth");\n',
    };
    expect(uses(files, "lib/auth.ts")).toEqual([
      "a.ts getSession via lib/index.ts",
      "c.ts * via lib/index.ts",
      "d.ts getSession via lib/index.ts",
      "e.ts *",
      "lib/index.ts * via lib/named.ts",
      "lib/named.ts getSession",
    ]);
    expect(uses(files, "lib/other.ts")).toContain("b.ts other via lib/index.ts");
    expect(uses(files, "lib/other.ts").some((item) => item.startsWith("a.ts"))).toBe(false);
  });

  it("follows namespace re-exports", () => {
    expect(uses({
      "lib/auth.ts": auth,
      "lib/index.ts": 'export * as auth from "./auth";\n',
      "a.ts": 'import { auth } from "./lib";\n',
    }, "lib/auth.ts")).toEqual(["a.ts * via lib/index.ts", "lib/index.ts *"]);
  });

  it("finds importers when files re-export each other in a circle", () => {
    const files = {
      "a.ts": 'export * from "./b";\n',
      "b.ts": 'export * from "./a";\nexport * from "./target";\n',
      "target.ts": "export const value = 1;\n",
      "viaA.ts": 'import * as all from "./a";\n',
      "viaB.ts": 'import { value } from "./b";\nimport { value as again } from "./a";\n',
    };
    expect(uses(files, "target.ts")).toEqual(expect.arrayContaining(["viaA.ts * via a.ts", "viaB.ts value via b.ts", "viaB.ts value via a.ts"]));
  });

  it("respects an export that hides a star re-export", () => {
    expect(uses({
      "target.ts": "export const value = 1;\n",
      "index.ts": 'export * from "./target";\nexport const value = 2;\n',
      "a.ts": 'import { value } from "./index";\n',
    }, "target.ts")).toEqual(["index.ts *"]);
  });

  it("follows workspace package names, and says when it cannot", () => {
    const files = {
      "packages/core/package.json": '{"name":"@acme/core","exports":{".":"./src/index.ts","./util":{"import":"./dist/util.js"}}}',
      "packages/core/src/index.ts": "export const run = 1;\n",
      "packages/core/src/util.ts": "export const util = 1;\n",
      "app/a.ts": 'import { run } from "@acme/core";\n',
      "app/b.ts": 'import { util } from "@acme/core/util";\n',
    };
    expect(uses(files, "packages/core/src/index.ts")).toEqual(["app/a.ts run"]);
    const util = context(files, "packages/core/src/util.ts");
    expect(util.importedBy).toEqual([]);
    expect(util.unknown).toEqual([expect.objectContaining({ category: "unresolved", paths: ["app/b.ts"] })]);
  });

  it("reports uses it cannot trace instead of an empty answer", () => {
    const result = context({
      "lib/auth.ts": `${auth}import "./gone";\nconst load = (name) => import(name);\n`,
      "a.ts": 'import { getSession } from "~/lib/auth";\n',
      "tsconfig.json": '{"compilerOptions":{"paths":{"~/*":["./wrong/*"]}}}',
      "b.ts": "const load = (name) => require(name);\n",
    }, "lib/auth.ts");
    expect(result.importedBy).toEqual([]);
    expect(result.unknown.map((item) => item.paths)).toEqual([["lib/auth.ts"], ["lib/auth.ts"], ["a.ts"], ["b.ts"]]);
  });

  it("sends a literal URL to the most specific route", () => {
    const files = {
      "app/api/users/[id]/route.ts": "export function GET() {}\nexport function DELETE() {}\n",
      "app/api/users/me/route.ts": "export function GET() {}\n",
      "a.ts": 'fetch("/api/users/me");\n',
      "b.ts": 'fetch(`/api/users/${id}`, { method: "DELETE" });\nfetch("https://example.com/api/users/1");\n',
    };
    const result = context(files, "app/api/users/[id]/route.ts");
    expect(result.route).toEqual({ route: "/api/users/:id", methods: ["GET", "DELETE"], calledBy: [{ path: "b.ts", line: 1, method: "DELETE", url: "/api/users/${}" }] });
    expect(result.frameworkEntry).toBe(true);
    expect(context(files, "app/api/users/me/route.ts").route?.calledBy.map((call) => call.path)).toEqual(["a.ts", "b.ts"]);
  });

  it("labels a test found only by its name, and skips unsupported files", () => {
    const files = { "src/billing.ts": "export const a = 1;\n", "src/billing.test.ts": "test('x', () => {});\n", "schema.prisma": "enum A { b }\n" };
    expect(context(files, "src/billing.ts").tests).toEqual([{ path: "src/billing.test.ts", match: "name" }]);
    expect(context(files, "schema.prisma")).toBeUndefined();
    expect(context(files, "missing.ts")).toBeUndefined();
  });
});
