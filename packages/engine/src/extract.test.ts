/**
 * Syntax-aware extraction: cases that pattern matching got wrong, plus the
 * shapes the TypeScript parser now recognizes.
 */
import { describe, expect, it } from "vitest";
import { analyze } from "./index";
import { extractFile, extractNextPageExtensions, extractRoute, matchRoute, toRoutePattern } from "./extract";

describe("extractFile", () => {
  it("ignores code that only appears in comments, strings, and templates", () => {
    const file = extractFile(
      "lib/docs.ts",
      [
        "// fetch('/api/commented')",
        "/* process.env.COMMENTED_SECRET */",
        "export const sample = `fetch(\"/api/sample\"); import x from './y';`;",
        "const label = \"process.env.IN_STRING\";",
      ].join("\n"),
    );
    expect(file.fetches).toEqual([]);
    expect(file.envRefs).toEqual([]);
    expect(file.imports).toEqual([]);
    expect(file.exports.map((exp) => exp.name)).toEqual(["sample"]);
  });

  it("does not treat lookalike identifiers as fetch or test calls", () => {
    const file = extractFile(
      "lib/form.ts",
      "refetch('/api/x');\nsubmit('form');\nclient.fetch('/api/y');\nwindow.fetch('/api/z');\n",
    );
    expect(file.fetches.map((call) => call.url)).toEqual(["/api/z"]);
    expect(file.testNames).toEqual([]);
  });

  it("reads the method from the same call only", () => {
    const file = extractFile(
      "lib/api.ts",
      "fetch('/api/a');\nfetch('/api/b', { method: 'post' });\nfetch('/api/c', options);\n",
    );
    expect(file.fetches).toEqual([
      { url: "/api/a", method: null, line: 1 },
      { url: "/api/b", method: "POST", line: 2 },
      { url: "/api/c", method: null, line: 3 },
    ]);
  });

  it("keeps template substitutions as unknown segments", () => {
    const file = extractFile("lib/team.ts", "fetch(`/api/team/${id}/members`);\n");
    expect(file.fetches[0]?.url).toBe("/api/team/${}/members");
    expect(matchRoute("/api/team/:id/members", "/api/team/${}/members")).toBe(true);
    expect(matchRoute("/api/team/settings/members", "/api/team/${}/members")).toBe(true);
    expect(matchRoute("/api/team/:id", "/api/team/${}/members")).toBe(false);
  });

  it("finds environment references in every access form", () => {
    const file = extractFile(
      "lib/env.ts",
      [
        "const a = process.env.API_KEY;",
        "const b = process.env['DATABASE_URL'];",
        "const { STRIPE_KEY, REGION: region } = process.env;",
        "const c = import.meta.env.VITE_URL;",
        "const d = process.env.lowercase;",
      ].join("\n"),
    );
    expect(file.envRefs.map((ref) => [ref.name, ref.line])).toEqual([
      ["API_KEY", 1],
      ["DATABASE_URL", 2],
      ["STRIPE_KEY", 3],
      ["REGION", 3],
      ["VITE_URL", 4],
    ]);
  });

  it("finds literal Bun and Deno environment references with source lines", () => {
    const file = extractFile(
      "lib/env.ts",
      [
        "const a = Bun.env.BUN_PORT;",
        'const b = Bun.env["BUN_HOST"];',
        "const { BUN_REGION: region } = Bun.env;",
        'const c = Deno.env.get("DENO_PORT");',
      ].join("\n"),
    );
    expect(file.envRefs).toEqual([
      { name: "BUN_PORT", line: 1 },
      { name: "BUN_HOST", line: 2 },
      { name: "BUN_REGION", line: 3 },
      { name: "DENO_PORT", line: 4 },
    ]);
  });

  it("ignores dynamic keys, unsupported methods, and lookalike receivers", () => {
    const file = extractFile(
      "lib/env.ts",
      [
        "Bun.env[key];",
        "Bun.env.lowercase;",
        "Deno.env.get(key);",
        "Deno.env.get();",
        'Deno.env.get("ONE", "TWO");',
        "Deno.env.get(`PREFIX_${key}`);",
        'Deno.env.get("lowercase");',
        'Deno.env.set("NOT_READ", "synthetic");',
        'runtime.Deno.env.get("NOT_GLOBAL_DENO");',
        'runtime.Bun.env["NOT_GLOBAL_BUN"];',
        '// Deno.env.get("COMMENT_ONLY")',
      ].join("\n"),
    );
    expect(file.envRefs).toEqual([]);
  });

  it("records every export form", () => {
    const file = extractFile(
      "lib/mod.ts",
      [
        "export const a = 1, b = 2;",
        "export const { c, d: [e] } = source;",
        "export abstract class Base {}",
        "export type Id = string;",
        "export interface Shape {}",
        "export enum Role { Admin }",
        "export { f as g };",
        "export default function Main() {}",
      ].join("\n"),
    );
    expect(file.exports.map((exp) => [exp.name, exp.isDefault])).toEqual([
      ["a", false],
      ["b", false],
      ["c", false],
      ["e", false],
      ["Base", false],
      ["Id", false],
      ["Shape", false],
      ["Role", false],
      ["g", false],
      ["Main", true],
    ]);
  });

  it("records anonymous defaults and CommonJS exports", () => {
    expect(extractFile("a.ts", "export default () => 1;\n").exports).toEqual([
      expect.objectContaining({ name: "default", line: 1, isDefault: true, kind: "value" }),
    ]);
    const cjs = extractFile("b.cjs", "module.exports = { one, two: 2 };\nexports.three = 3;\nmodule.exports.four = 4;\n");
    expect(cjs.exports.map((exp) => exp.name)).toEqual(["one", "two", "three", "four"]);
  });

  it("records named, type-only, re-exported, and required imports", () => {
    const file = extractFile(
      "app/page.tsx",
      [
        "import React, { useState as useLocal } from 'react';",
        "import type { User } from '@/lib/user';",
        "import * as db from './db';",
        "import './side-effect.css';",
        "export { helper } from './helpers';",
        "const { parse } = require('./parse');",
        "const lazy = import('./lazy');",
        "const dynamic = import(path);",
        "const legacy = require(name);",
      ].join("\n"),
    );
    expect(file.imports.map((imp) => imp.specifier)).toEqual([
      "react",
      "@/lib/user",
      "./db",
      "./side-effect.css",
      "./helpers",
      "./parse",
      "./lazy",
    ]);
    expect(file.namedImports.map((imp) => [imp.specifier, imp.names])).toEqual([
      ["react", ["default", "useState"]],
      ["@/lib/user", ["User"]],
      ["./db", ["*"]],
      ["./helpers", ["helper"]],
      ["./parse", ["parse"]],
    ]);
    expect(file.dynamicLines).toEqual([8, 9]);
  });

  it("collects test names including modifiers", () => {
    const file = extractFile(
      "lib/a.test.ts",
      "describe('suite', () => { it.only('one', () => {}); test.skip(`two`, () => {}); });\n",
    );
    expect(file.testNames).toEqual(["suite", "one", "two"]);
  });

  it("skips files the parser does not read", () => {
    const file = extractFile("README.md", "fetch('/api/x') and process.env.SECRET");
    expect(file.fetches).toEqual([]);
    expect(file.envRefs).toEqual([]);
  });

  it("parses JSX in .js files and tolerates syntax errors", () => {
    expect(extractFile("a.js", "export const A = () => <div>{process.env.FLAG}</div>;\n").envRefs).toHaveLength(1);
    expect(extractFile("b.ts", "export const ok = 1;\nconst broken = (;\n").exports.map((exp) => exp.name)).toEqual([
      "ok",
    ]);
  });
});

describe("extractRoute", () => {
  it("reads function, const, and aliased handlers", () => {
    const route = extractRoute(
      "app/api/items/[id]/route.ts",
      [
        "// export function DELETE() {}",
        "export async function GET() {}",
        "export const POST = withAuth(handler);",
        "export { handler as PUT };",
        "export const dynamic = 'force-dynamic';",
      ].join("\n"),
    );
    expect(route?.route).toBe("/api/items/:id");
    expect(route?.methods).toEqual(["GET", "POST", "PUT"]);
    expect(route?.methodLines).toEqual({ GET: 2, POST: 3, PUT: 4 });
  });

  it("reads App Router route files and Pages Router files with extended extensions only when configured", () => {
    expect(extractRoute("app/api/users/route.mts", "export async function GET() {}\n")).toBeNull();
    expect(extractRoute("pages/api/users/index.cjs", "module.exports = function handler() {};\n")).toBeNull();

    const extended = ["tsx", "ts", "jsx", "js", "mts", "cts", "mjs", "cjs"];
    const appRoute = extractRoute("app/api/users/route.mts", "export async function GET() {}\n", extended);
    expect(appRoute?.route).toBe("/api/users");
    expect(appRoute?.methods).toEqual(["GET"]);

    const pagesRoute = extractRoute(
      "pages/api/users/index.cjs",
      "module.exports = function handler() {};\n",
      extended,
    );
    expect(pagesRoute?.route).toBe("/api/users");
    // No method exports: apiMethodRule treats methods.length === 0 as handles everything.
    expect(pagesRoute?.methods).toEqual([]);
  });

  describe("next.config pageExtensions", () => {
    it("uses default extensions when no next.config is present or pageExtensions is omitted", async () => {
      const client = 'fetch("/api/ok");\nfetch("/api/stray");\nfetch("/api/mts-route");\n';
      const noConfig = await analyze(
        {
          files: [
            { path: "app/api/ok/route.ts", content: "export async function GET() {}\n" },
            { path: "app/api/stray/route.mjs", content: "export async function GET() {}\n" },
            { path: "pages/api/mts-route.mts", content: "export default function handler() {}\n" },
            { path: "src/client.ts", content: client },
          ],
          changes: [{ path: "src/client.ts", base: null, head: client }],
        },
        { enrichment: false },
      );
      expect(noConfig.missing.filter((f) => f.ruleId === "API_ROUTE_001").map((f) => f.title).sort()).toEqual([
        "No route matches /api/mts-route",
        "No route matches /api/stray",
      ]);
      expect(noConfig.unknown).toHaveLength(0);

      const defaultConfig = await analyze(
        {
          files: [
            {
              path: "next.config.ts",
              content: "const nextConfig = { reactStrictMode: true };\nexport default nextConfig;\n",
            },
            { path: "app/api/ok/route.ts", content: "export async function GET() {}\n" },
            { path: "app/api/stray/route.mjs", content: "export async function GET() {}\n" },
            { path: "src/client.ts", content: 'fetch("/api/ok");\nfetch("/api/stray");\n' },
          ],
          changes: [{ path: "src/client.ts", base: null, head: 'fetch("/api/ok");\nfetch("/api/stray");\n' }],
        },
        { enrichment: false },
      );
      expect(defaultConfig.missing.filter((f) => f.ruleId === "API_ROUTE_001").map((f) => f.title)).toEqual([
        "No route matches /api/stray",
      ]);
      expect(defaultConfig.unknown).toHaveLength(0);
    });

    it("reads a literal pageExtensions array from ESM, const-exported, and CJS Next configs", async () => {
      expect(extractNextPageExtensions("next.config.mjs", 'export default { pageExtensions: ["ts", "mts"] };\n')).toEqual({
        status: "configured",
        extensions: ["mts", "ts"],
        path: "next.config.mjs",
      });
      expect(
        extractNextPageExtensions(
          "next.config.ts",
          'import type { NextConfig } from "next";\nconst nextConfig: NextConfig = { pageExtensions: ["tsx", "mdx"] };\nexport default nextConfig;\n',
        ),
      ).toEqual({
        status: "configured",
        extensions: ["tsx", "mdx"],
        path: "next.config.ts",
      });
      expect(
        extractNextPageExtensions("next.config.js", 'module.exports = { pageExtensions: ["js", "jsx", "mjs"] };\n'),
      ).toEqual({
        status: "configured",
        extensions: ["jsx", "mjs", "js"],
        path: "next.config.js",
      });

      const client = 'fetch("/api/only-mts");\nfetch("/api/unlisted-js");\n';
      const report = await analyze(
        {
          files: [
            { path: "next.config.mjs", content: 'export default { pageExtensions: ["mts"] };\n' },
            { path: "app/api/only-mts/route.mts", content: "export async function GET() {}\n" },
            { path: "pages/api/unlisted-js.js", content: "export default function handler() {}\n" },
            { path: "src/client.ts", content: client },
          ],
          changes: [{ path: "src/client.ts", base: null, head: client }],
        },
        { enrichment: false },
      );
      expect(report.missing.filter((f) => f.ruleId === "API_ROUTE_001").map((f) => f.title)).toEqual([
        "No route matches /api/unlisted-js",
      ]);
      expect(report.unknown).toHaveLength(0);
    });

    it("strips multi-dot custom pageExtensions suffixes like page.tsx and api.ts", async () => {
      const custom = ["page.tsx", "api.ts"];
      expect(toRoutePattern("pages/api/users.api.ts", custom)).toBe("/api/users");
      expect(toRoutePattern("pages/api/users/index.api.ts", custom)).toBe("/api/users");
      expect(toRoutePattern("app/dashboard/page.page.tsx", custom)).toBe("/dashboard");
      expect(toRoutePattern("app/api/orders/route.api.ts", custom)).toBe("/api/orders");
      expect(toRoutePattern("pages/api/users.ts", custom)).toBeNull();

      const client = 'fetch("/api/users");\nfetch("/api/orders");\nfetch("/api/plain");\n';
      const report = await analyze(
        {
          files: [
            { path: "next.config.ts", content: 'export default { pageExtensions: ["page.tsx", "api.ts"] };\n' },
            { path: "pages/api/users.api.ts", content: "export default function handler() {}\n" },
            { path: "app/api/orders/route.api.ts", content: "export async function GET() {}\n" },
            { path: "pages/api/plain.ts", content: "export default function handler() {}\n" },
            { path: "src/client.ts", content: client },
          ],
          changes: [{ path: "src/client.ts", base: null, head: client }],
        },
        { enrichment: false },
      );
      expect(report.missing.filter((f) => f.ruleId === "API_ROUTE_001").map((f) => f.title)).toEqual([
        "No route matches /api/plain",
      ]);
      expect(report.unknown).toHaveLength(0);
    });

    it("strips the custom suffix when a plain suffix is also listed, as Next.js does", () => {
      const mixed = ["api.ts", "ts"];
      expect(toRoutePattern("pages/api/users.api.ts", mixed)).toBe("/api/users");
      expect(toRoutePattern("pages/api/users.ts", mixed)).toBe("/api/users");
      expect(toRoutePattern("pages/api/v1.2/items.api.ts", mixed)).toBe("/api/v1.2/items");
    });

    it("uses the defaults with no Unknown when a wrapped or function config never names pageExtensions", async () => {
      const wrapped = [
        { path: "next.config.mjs", content: 'import { withSentryConfig } from "@sentry/nextjs";\nconst nextConfig = { reactStrictMode: true };\nexport default withSentryConfig(nextConfig, { silent: true });\n' },
        { path: "next.config.ts", content: 'import createNextIntlPlugin from "next-intl/plugin";\nconst withNextIntl = createNextIntlPlugin();\nexport default withNextIntl({});\n' },
        { path: "next.config.js", content: "module.exports = (phase) => ({ reactStrictMode: phase !== 'x' });\n" },
        { path: "next.config.ts", content: 'const shared = { reactStrictMode: true };\nexport default withX({ ...shared, poweredByHeader: false });\n' },
      ];
      for (const cfg of wrapped) {
        expect(extractNextPageExtensions(cfg.path, cfg.content)).toEqual({ status: "default" });
      }

      const client = 'fetch("/api/users");\n';
      const report = await analyze(
        {
          files: [
            wrapped[0]!,
            { path: "app/api/users/route.ts", content: "export async function GET() {}\n" },
            { path: "src/client.ts", content: client },
          ],
          changes: [{ path: "src/client.ts", base: null, head: client }],
        },
        { enrichment: false },
      );
      expect(report.missing.filter((f) => f.ruleId === "API_ROUTE_001")).toHaveLength(0);
      expect(report.unknown).toHaveLength(0);
    });

    it("reads pageExtensions through plugin wrappers that take the config first", () => {
      expect(
        extractNextPageExtensions("next.config.mjs", 'import withMDX from "@next/mdx";\nexport default withMDX({ pageExtensions: ["ts", "mdx"] });\n'),
      ).toEqual({ status: "configured", extensions: ["mdx", "ts"], path: "next.config.mjs" });
      expect(
        extractNextPageExtensions(
          "next.config.mjs",
          'const nextConfig = { pageExtensions: ["page.tsx", "tsx"] };\nexport default withA(withB(nextConfig));\n',
        ),
      ).toEqual({ status: "configured", extensions: ["page.tsx", "tsx"], path: "next.config.mjs" });
    });

    it("keeps legacy route behavior and emits an Unknown when pageExtensions cannot be read statically", async () => {
      const unreadableConfigs = [
        { path: "next.config.ts", content: 'const ext = ["ts"];\nexport default { pageExtensions: [...ext, "mdx"] };\n' },
        { path: "next.config.js", content: "module.exports = { pageExtensions: getExtensions() };\n" },
        { path: "next.config.mjs", content: 'export default withX({ reactStrictMode: true }, { pageExtensions: ["ts"] });\n' },
        { path: "next.config.js", content: "module.exports = (phase) => ({ pageExtensions: ['ts'] });\n" },
        { path: "next.config.ts", content: 'import { baseConfig } from "./base";\nexport default { ...baseConfig };\n' },
        { path: "next.config.js", content: 'module.exports = { ["page" + "Extensions"]: ["mjs"] };\n' },
      ];
      for (const cfg of unreadableConfigs) {
        const res = extractNextPageExtensions(cfg.path, cfg.content);
        expect(res.status).toBe("unreadable");
      }

      const client = 'fetch("/api/legacy-mjs");\n';
      const report = await analyze(
        {
          files: [
            { path: "next.config.mjs", content: "export default { pageExtensions: getExtensions() };\n" },
            { path: "app/api/legacy-mjs/route.mjs", content: "export async function GET() {}\n" },
            { path: "src/client.ts", content: client },
          ],
          changes: [{ path: "src/client.ts", base: null, head: client }],
        },
        { enrichment: false },
      );
      expect(report.missing.filter((f) => f.ruleId === "API_ROUTE_001")).toHaveLength(0);
      expect(report.unknown.some((u) => u.paths.includes("next.config.mjs") && u.detail.includes("pageExtensions"))).toBe(true);
    });
  });

  it("matches single dynamic, catch-all, and optional catch-all route segments", async () => {
    const single = toRoutePattern("app/api/items/[id]/route.ts");
    const catchAll = toRoutePattern("app/api/files/[...path]/route.ts");
    const optionalCatchAll = toRoutePattern("app/api/docs/[[...slug]]/route.ts");

    expect(single).toBe("/api/items/:id");
    expect(catchAll).toBe("/api/files/:path+");
    expect(optionalCatchAll).toBe("/api/docs/:slug*");

    expect(matchRoute(single!, "/api/items/123")).toBe(true);
    expect(matchRoute(single!, "/api/items")).toBe(false);
    expect(matchRoute(single!, "/api/items/123/extra")).toBe(false);

    expect(matchRoute(catchAll!, "/api/files")).toBe(false);
    expect(matchRoute(catchAll!, "/api/files/a")).toBe(true);
    expect(matchRoute(catchAll!, "/api/files/a/b/c")).toBe(true);
    expect(matchRoute(catchAll!, "/api/other/a/b")).toBe(false);

    expect(matchRoute(optionalCatchAll!, "/api/docs")).toBe(true);
    expect(matchRoute(optionalCatchAll!, "/api/docs/intro")).toBe(true);
    expect(matchRoute(optionalCatchAll!, "/api/docs/guides/setup")).toBe(true);
    expect(matchRoute(optionalCatchAll!, "/api")).toBe(false);

    const report = await analyze(
      {
        files: [
          { path: "app/api/files/[...path]/route.ts", content: "export async function GET() {}\n" },
          { path: "app/api/docs/[[...slug]]/route.ts", content: "export async function GET() {}\n" },
        ],
        changes: [
          {
            path: "lib/client.ts",
            base: null,
            head: [
              'fetch("/api/files/a/b");',
              'fetch("/api/docs");',
              'fetch("/api/docs/guides/setup");',
            ].join("\n"),
          },
        ],
      },
      { enrichment: false },
    );
    expect(report.missing.filter((item) => item.ruleId === "API_ROUTE_001")).toHaveLength(0);
  });
});

describe("export breakage with default exports", () => {
  it("flags a removed default export that is still imported", async () => {
    const report = await analyze(
      {
        files: [{ path: "app/page.tsx", content: "import Button from '../lib/button';\nexport default Button;\n" }],
        changes: [
          {
            path: "lib/button.tsx",
            base: "export default function Button() { return null; }\n",
            head: "export function Button() { return null; }\n",
          },
        ],
      },
      { enrichment: false },
    );
    const breakage = report.missing.filter((item) => item.ruleId === "EXPORT_BREAKAGE_001");
    expect(breakage).toHaveLength(1);
    expect(breakage[0]?.title).toContain("default");
  });
});

describe("export kinds and hashes", () => {
  const exportsOf = (content: string) => extractFile("lib/mod.ts", content).exports;

  it("classifies value, type, and re-exported bindings", () => {
    const kinds = exportsOf(
      [
        "export const a = 1;",
        "export type T = string;",
        "export interface I {}",
        "export declare function d(): void;",
        "interface Local {}",
        "export { Local };",
        "export type { Other } from './other';",
        "export { x } from './x';",
        "export * as ns from './ns';",
      ].join("\n"),
    ).map((exp) => [exp.name, exp.kind]);
    expect(kinds).toEqual([
      ["a", "value"],
      ["T", "type"],
      ["I", "type"],
      ["d", "type"],
      ["Local", "type"],
      ["Other", "type"],
      ["x", "reexport"],
      ["ns", "reexport"],
    ]);
  });

  it("records the source name before a named re-export is renamed", () => {
    const exports = exportsOf('export { foo as bar, baz } from "./b";\nexport { local as alias };');
    expect(exports.map((exp) => [exp.name, exp.reexport])).toEqual([
      ["bar", { specifier: "./b", name: "foo" }],
      ["baz", { specifier: "./b", name: "baz" }],
      ["alias", undefined],
    ]);
  });

  it("matches local exports to imported bindings even when the imports come later", () => {
    const file = extractFile(
      "lib/mod.ts",
      [
        "export { bar as foo, extra, make as create, local as own, type Item };",
        'import make, { foo as bar, extra } from "./b";',
        'import type { Item } from "./types";',
        "const local = 1;",
      ].join("\n"),
    );
    expect(file.exports.map((exp) => [exp.name, exp.kind, exp.reexport])).toEqual([
      ["foo", "reexport", { specifier: "./b", name: "foo" }],
      ["extra", "reexport", { specifier: "./b", name: "extra" }],
      ["create", "reexport", { specifier: "./b", name: "default" }],
      ["own", "value", undefined],
      ["Item", "type", { specifier: "./types", name: "Item" }],
    ]);
    expect(file.namedImports).toEqual([
      { specifier: "./b", names: ["default", "foo", "extra"], line: 2 },
      { specifier: "./types", names: ["Item"], line: 3 },
    ]);
  });

  it("ignores comment and formatting edits but not behavior edits", () => {
    const [base] = exportsOf("export function f(a: number) {\n  return a + 1;\n}\n");
    const [reformatted] = exportsOf("// note\nexport function f( a:number ){ /* why */ return a+1 }\n");
    const [changed] = exportsOf("export function f(a: number) {\n  return a + 2;\n}\n");
    expect(reformatted?.hash).toBe(base?.hash);
    expect(changed?.hash).not.toBe(base?.hash);
  });

  it("hashes the local declaration behind an export list", () => {
    const [base] = exportsOf("const f = () => 1;\nexport { f };\n");
    const [changed] = exportsOf("const f = () => 2;\nexport { f };\n");
    expect(changed?.hash).not.toBe(base?.hash);
  });

  it("keeps whitespace inside string and template literals", () => {
    const [base] = exportsOf('export const f = () => "x  y" + `a  ${1}  b`;\n');
    const [string] = exportsOf('export const f = () => "x y" + `a  ${1}  b`;\n');
    const [template] = exportsOf('export const f = () => "x  y" + `a ${1}  b`;\n');
    const [reformatted] = exportsOf('export const f = () =>\n  "x  y" +\n  `a  ${1}  b`\n');
    expect(string?.hash).not.toBe(base?.hash);
    expect(template?.hash).not.toBe(base?.hash);
    expect(reformatted?.hash).toBe(base?.hash);
  });

  it("folds local helpers into the hash of the export that uses them", () => {
    const [base] = exportsOf("const rate = 2;\nfunction helper(a: number) { return a * rate; }\nexport function f(a: number) { return helper(a); }\n");
    const [helper] = exportsOf("const rate = 2;\nfunction helper(a: number) { return a * rate + 1; }\nexport function f(a: number) { return helper(a); }\n");
    const [constant] = exportsOf("const rate = 3;\nfunction helper(a: number) { return a * rate; }\nexport function f(a: number) { return helper(a); }\n");
    const [unrelated] = exportsOf("const rate = 2;\nconst other = 9;\nfunction helper(a: number) { return a * rate; }\nexport function f(a: number) { return helper(a); }\n");
    const [typeOnly] = exportsOf("type N = number;\nconst rate = 2;\nfunction helper(a: number) { return a * rate; }\nexport function f(a: N) { return helper(a); }\n");
    const [typeChanged] = exportsOf("type N = number | bigint;\nconst rate = 2;\nfunction helper(a: number) { return a * rate; }\nexport function f(a: N) { return helper(a); }\n");
    expect(helper?.hash).not.toBe(base?.hash);
    expect(constant?.hash).not.toBe(base?.hash);
    expect(unrelated?.hash).toBe(base?.hash);
    expect(typeChanged?.hash).toBe(typeOnly?.hash);
  });
});

describe("test coverage precision", () => {
  const coverage = async (path: string, base: string | null, head: string) => {
    const report = await analyze({ files: [], changes: [{ path, base, head }] }, { enrichment: false });
    return report.untested.filter((item) => item.ruleId === "TEST_COVERAGE_001");
  };

  it("reports only exports whose behavior changed", async () => {
    const [finding] = await coverage(
      "lib/math.ts",
      "export const add = (a: number, b: number) => a + b;\nexport const sub = (a: number, b: number) => a - b;\n",
      "export const add = (a: number, b: number) => a + b;\nexport const sub = (a: number, b: number) => b - a;\n",
    );
    expect(finding?.explanation).toContain("changes sub.");
    expect(finding?.evidence[0]?.startLine).toBe(2);
  });

  it("stays quiet for comment, formatting, and type-only edits", async () => {
    expect(
      await coverage("lib/math.ts", "export const add = (a: number) => a + 1;\n", "// Adds one.\nexport const add = (a:number)=>a+1\n"),
    ).toHaveLength(0);
    expect(await coverage("lib/types.ts", "export type Id = string;\n", "export type Id = number;\n")).toHaveLength(0);
  });

  it("skips framework entry points", async () => {
    const head = "export default function Page() { return 1; }\n";
    expect(await coverage("app/about/page.tsx", null, head)).toHaveLength(0);
    expect(await coverage("next.config.ts", null, "export default { a: 1 };\n")).toHaveLength(0);
    expect(await coverage("pages/api/items.ts", null, head)).toHaveLength(1);
  });
});
