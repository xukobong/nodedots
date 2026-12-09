import { describe, expect, it } from "vitest";
import { analyze } from "./index";
import { createResolver, joinPath, parseModuleConfigs } from "./resolve";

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
});
