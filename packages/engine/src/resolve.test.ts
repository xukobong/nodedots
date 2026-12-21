import { describe, expect, it } from "vitest";
import { analyze } from "./index";
import { createResolver, isModuleConfigFamilyPath, joinPath, parseModuleConfigs } from "./resolve";

function resolverFor(files: Record<string, string>) {
  const contents = new Map(Object.entries(files));
  return createResolver(new Set(contents.keys()), parseModuleConfigs(contents));
}

describe("joinPath", () => {
  it("normalizes and refuses to leave the repository", () => {
    expect(joinPath("a/b", "../c/./d")).toBe("a/c/d");
    expect(joinPath("", "../outside")).toBeNull();
  });
});

describe("module resolution", () => {
  it("follows tsconfig paths, including comments and trailing commas", () => {
    const resolver = resolverFor({
      "tsconfig.json": `{
        // Next.js default
        "compilerOptions": { "paths": { "@/*": ["./src/*"], "~utils": ["./src/lib/utils.ts"], }, },
      }`,
      "src/lib/auth.ts": "",
      "src/lib/utils.ts": "",
      "app/page.tsx": "",
    });
    expect(resolver.resolve("app/page.tsx", "@/lib/auth")).toBe("src/lib/auth.ts");
    expect(resolver.resolve("app/page.tsx", "~utils")).toBe("src/lib/utils.ts");
    expect(resolver.resolve("app/page.tsx", "@/missing")).toBeNull();
    expect(resolver.isLocal("app/page.tsx", "@/missing")).toBe(true);
    expect(resolver.isLocal("app/page.tsx", "react")).toBe(false);
    expect(resolver.isLocal("app/page.tsx", "./globals.css")).toBe(false);
    expect(resolver.isLocal("app/page.tsx", "@/icons/logo.svg?react")).toBe(false);
  });

  it("resolves paths against baseUrl and bare specifiers under it", () => {
    const resolver = resolverFor({
      "tsconfig.json": `{"compilerOptions":{"baseUrl":"src","paths":{"#db/*":["server/db/*"]}}}`,
      "src/server/db/client.ts": "",
      "src/components/Button.tsx": "",
      "src/index.ts": "",
    });
    expect(resolver.resolve("src/index.ts", "#db/client")).toBe("src/server/db/client.ts");
    expect(resolver.resolve("src/index.ts", "components/Button")).toBe("src/components/Button.tsx");
    expect(resolver.resolve("src/index.ts", "lodash")).toBeNull();
    expect(resolver.isLocal("src/index.ts", "lodash")).toBe(false);
  });

  it("inherits relative extends and uses the nearest config", () => {
    const resolver = resolverFor({
      "tsconfig.base.json": `{"compilerOptions":{"paths":{"@shared/*":["packages/shared/src/*"]}}}`,
      "tsconfig.json": `{"extends":"./tsconfig.base.json"}`,
      "apps/web/tsconfig.json": `{"extends":"../../tsconfig.base","compilerOptions":{"paths":{"@/*":["./src/*"]}}}`,
      "packages/shared/src/money.ts": "",
      "apps/web/src/cart.ts": "",
      "apps/web/src/page.ts": "",
      "scripts/seed.ts": "",
    });
    expect(resolver.resolve("scripts/seed.ts", "@shared/money")).toBe("packages/shared/src/money.ts");
    expect(resolver.resolve("apps/web/src/page.ts", "@/cart")).toBe("apps/web/src/cart.ts");
    // The app config's own paths replace the inherited ones, as in TypeScript.
    expect(resolver.resolve("apps/web/src/page.ts", "@shared/money")).toBeNull();
  });

  it("maps ESM .js specifiers to TypeScript sources", () => {
    const resolver = resolverFor({ "src/a.ts": "", "src/b.tsx": "", "src/c.mts": "", "src/d.js": "" });
    expect(resolver.resolve("src/a.ts", "./b.js")).toBe("src/b.tsx");
    expect(resolver.resolve("src/a.ts", "./c.mjs")).toBe("src/c.mts");
    expect(resolver.resolve("src/b.tsx", "./a.js")).toBe("src/a.ts");
    expect(resolver.resolve("src/a.ts", "./d.js")).toBe("src/d.js");
  });

  it("keeps the config-free @/ fallback for root and src layouts", () => {
    expect(resolverFor({ "lib/x.ts": "", "a.ts": "" }).resolve("a.ts", "@/lib/x")).toBe("lib/x.ts");
    expect(resolverFor({ "src/lib/x.ts": "", "a.ts": "" }).resolve("a.ts", "@/lib/x")).toBe("src/lib/x.ts");
  });

  it("includes package.json in module config family paths", () => {
    expect(isModuleConfigFamilyPath("package.json")).toBe(true);
    expect(isModuleConfigFamilyPath("packages/app/package.json")).toBe(true);
    expect(isModuleConfigFamilyPath("package-lock.json")).toBe(false);
  });
});

describe("package.json subpath imports", () => {
  it("resolves exact and wildcard entries, including ESM .js swaps and specificity", () => {
    const resolver = resolverFor({
      "package.json": JSON.stringify({
        imports: {
          "#utils": "./src/lib/utils.ts",
          "#lib/*": "./src/lib/*",
          "#lib/special": "./src/special.ts",
          "#esm/*.js": "./src/esm/*.js",
        },
      }),
      "src/lib/utils.ts": "",
      "src/lib/a.ts": "",
      "src/lib/special.ts": "",
      "src/special.ts": "",
      "src/esm/mod.ts": "",
      "src/app/page.ts": "",
    });
    expect(resolver.resolve("src/app/page.ts", "#utils")).toBe("src/lib/utils.ts");
    expect(resolver.resolve("src/app/page.ts", "#lib/a")).toBe("src/lib/a.ts");
    // Exact match wins over wildcard.
    expect(resolver.resolve("src/app/page.ts", "#lib/special")).toBe("src/special.ts");
    // Suffix wildcard with .js -> .ts source swap.
    expect(resolver.resolve("src/app/page.ts", "#esm/mod.js")).toBe("src/esm/mod.ts");
  });

  it("uses the nearest package.json and coexists with tsconfig paths", () => {
    const resolver = resolverFor({
      "package.json": JSON.stringify({ imports: { "#lib/*": "./src/lib/*" } }),
      "tsconfig.json": JSON.stringify({ compilerOptions: { paths: { "@/*": ["./src/*"] } } }),
      "packages/web/package.json": JSON.stringify({ imports: { "#lib/*": "./lib/*" } }),
      "packages/empty/package.json": JSON.stringify({ name: "empty" }),
      "src/lib/a.ts": "",
      "src/app.ts": "",
      "packages/web/lib/a.ts": "",
      "packages/web/index.ts": "",
      "packages/empty/index.ts": "",
    });
    expect(resolver.resolve("src/app.ts", "#lib/a")).toBe("src/lib/a.ts");
    expect(resolver.resolve("src/app.ts", "@/lib/a")).toBe("src/lib/a.ts");
    expect(resolver.resolve("packages/web/index.ts", "#lib/a")).toBe("packages/web/lib/a.ts");
    // Nearest package.json without imports does not fall through to root package.json.
    expect(resolver.resolve("packages/empty/index.ts", "#lib/a")).toBeNull();
    expect(resolver.isLocal("packages/empty/index.ts", "#lib/a")).toBe(true);
  });

  it("picks deterministic targets for conditional and array entries", () => {
    const resolver = resolverFor({
      "package.json": JSON.stringify({
        imports: {
          "#cond/*": {
            import: "./src/esm/*.ts",
            require: "./src/cjs/*.ts",
            default: "./src/default/*.ts",
          },
          "#nested": {
            node: { import: "./src/node-esm.ts", default: "./src/node-default.ts" },
            default: "./src/browser.ts",
          },
          "#dist-fallback/*": {
            import: "./dist/lib/*.js",
            default: "./src/lib/*.ts",
          },
          "#arr": ["./src/missing.ts", "./src/fallback.ts"],
        },
      }),
      "src/esm/a.ts": "",
      "src/default/a.ts": "",
      "src/node-esm.ts": "",
      "src/browser.ts": "",
      "src/lib/b.ts": "",
      "src/fallback.ts": "",
      "src/index.ts": "",
    });
    expect(resolver.resolve("src/index.ts", "#cond/a")).toBe("src/esm/a.ts");
    expect(resolver.resolve("src/index.ts", "#nested")).toBe("src/node-esm.ts");
    expect(resolver.resolve("src/index.ts", "#dist-fallback/b")).toBe("src/lib/b.ts");
    expect(resolver.resolve("src/index.ts", "#arr")).toBe("src/fallback.ts");
  });

  it("keeps unresolvable entries unknown rather than guessing, and ignores external targets", () => {
    const resolver = resolverFor({
      "package.json": JSON.stringify({
        imports: {
          "#lib/*": "./src/lib/*",
          "#lib/broken": "./src/does-not-exist.ts",
          "#blocked": null,
          "#custom": { "my-custom-condition": "./src/lib/a.ts" },
          "#ext": "lodash",
        },
      }),
      "src/lib/a.ts": "",
      "src/lib/broken.ts": "",
      "src/index.ts": "",
    });
    // Missing target file stays unresolved and local.
    expect(resolver.resolve("src/index.ts", "#lib/missing")).toBeNull();
    expect(resolver.isLocal("src/index.ts", "#lib/missing")).toBe(true);
    // Exact match with missing target does not fall back to wildcard #lib/*.
    expect(resolver.resolve("src/index.ts", "#lib/broken")).toBeNull();
    expect(resolver.isLocal("src/index.ts", "#lib/broken")).toBe(true);
    // Null, unknown condition, unmapped, and traversal entries stay unknown.
    expect(resolver.resolve("src/index.ts", "#blocked")).toBeNull();
    expect(resolver.isLocal("src/index.ts", "#blocked")).toBe(true);
    expect(resolver.resolve("src/index.ts", "#custom")).toBeNull();
    expect(resolver.isLocal("src/index.ts", "#custom")).toBe(true);
    expect(resolver.resolve("src/index.ts", "#unmapped/x")).toBeNull();
    expect(resolver.isLocal("src/index.ts", "#unmapped/x")).toBe(true);
    expect(resolver.resolve("src/index.ts", "#lib/../lib/a")).toBeNull();
    // External package target is not local.
    expect(resolver.resolve("src/index.ts", "#ext")).toBeNull();
    expect(resolver.isLocal("src/index.ts", "#ext")).toBe(false);
  });

  it("ignores malformed package.json without throwing and does not fall back to parent imports", () => {
    const resolver = resolverFor({
      "package.json": JSON.stringify({ imports: { "#lib/*": "./src/lib/*" } }),
      "src/lib/a.ts": "",
      "packages/broken/package.json": "{ not valid json",
      "packages/broken/src/index.ts": "",
    });
    expect(resolver.resolve("packages/broken/src/index.ts", "#lib/a")).toBeNull();
    expect(resolver.isLocal("packages/broken/src/index.ts", "#lib/a")).toBe(true);
  });
});

describe("analysis with aliases", () => {
  it("finds a removed export imported through a tsconfig alias", async () => {
    const report = await analyze(
      {
        files: [
          { path: "tsconfig.json", content: `{"compilerOptions":{"paths":{"@/*":["./src/*"]}}}` },
          { path: "src/app/view.ts", content: "import { format } from '@/lib/format';\nexport const v = format;\n" },
        ],
        changes: [{ path: "src/lib/format.ts", base: "export const format = 1;\n", head: "export const render = 1;\n" }],
      },
      { enrichment: false },
    );
    const breakage = report.missing.filter((item) => item.ruleId === "EXPORT_BREAKAGE_001");
    expect(breakage).toHaveLength(1);
    expect(breakage[0]?.evidence[0]?.path).toBe("src/app/view.ts");
    expect(report.unknown.filter((item) => item.category === "unresolved")).toHaveLength(0);
  });

  it("records unresolvable subpath imports as unknown rather than guessing", async () => {
    const report = await analyze(
      {
        files: [
          { path: "package.json", content: JSON.stringify({ imports: { "#lib/*": "./src/lib/*" } }) },
          { path: "src/app/view.ts", content: "import { x } from '#lib/missing';\nexport const v = x;\n" },
        ],
        changes: [{ path: "src/lib/a.ts", base: "export const a = 1;\n", head: "export const b = 1;\n" }],
      },
      { enrichment: false },
    );
    expect(report.missing.filter((item) => item.ruleId === "EXPORT_BREAKAGE_001")).toHaveLength(0);
    const unresolved = report.unknown.filter((item) => item.category === "unresolved");
    expect(unresolved).toHaveLength(1);
    expect(unresolved[0]?.detail).toContain("#lib/missing");
  });
});
