/**
 * Engine verification: fixtures from docs scenarios plus unit coverage for
 * routing, resolution, ranking, budgets, enrichment gating, and the honesty
 * boundaries in docs/15 (no fabricated findings, no silent trimming).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { analyze } from "./index";
import type { ImpactReport } from "./types";
import {
  apiContracts,
  authMigration,
  dynamicImport,
  envVar,
  envVarWithoutExample,
  exportRename,
  exportRenameClean,
  importChain,
  manyUntested,
  roleEnum,
} from "./fixtures";
import { matchRoute, parseEnvExample, toRoutePattern } from "./extract";
import { resolveImport } from "./graph";
import { dedupeFindings, rankFindings } from "./report";
import type { Finding } from "./types";

function finding(overrides: Partial<Finding> & { fingerprint: string }): Finding {
  return {
    ruleId: "TEST",
    ruleVersion: "1",
    state: "MISSING",
    facet: "MISSING",
    severity: "low",
    confidence: { band: "high", explanation: "test" },
    origin: "rule",
    title: "test",
    explanation: "test",
    evidence: [],
    nextStep: "test",
    ...overrides,
  };
}

describe("auth migration (overview §6)", () => {
  let report: ImpactReport;
  beforeAll(async () => {
    report = await analyze(authMigration());
  });

  it("requires manual review of the auth boundary", () => {
    expect(report.actionRequired).toHaveLength(1);
    expect(report.actionRequired[0]?.ruleId).toBe("AUTH_BOUNDARY_001");
    expect(report.actionRequired[0]?.evidence[0]?.path).toBe("middleware.ts");
  });

  it("flags changed behavior without related tests", () => {
    const paths = report.untested.map((item) => item.evidence[0]?.path);
    expect(paths).toContain("db/schema/users.ts");
    // App Router pages are framework entry points, not unit-test targets.
    expect(paths).not.toContain("app/login/page.tsx");
  });

  it("traces affected consumers through imports", () => {
    const billing = report.affected.find((item) => item.path === "api/billing/customers.ts");
    expect(billing).toBeDefined();
    expect(billing?.via).toEqual(["db/schema/users.ts", "api/billing/customers.ts"]);
  });

  it("does not fabricate the semantic billing conflict", () => {
    // The firebase_uid → Stripe mapping consequence needs AI enrichment
    // (docs/04); deterministic rules must not invent it.
    expect(report.conflicting).toHaveLength(0);
    expect(report.missing.filter((item) => item.ruleId === "EXPORT_BREAKAGE_001")).toHaveLength(0);
  });

  it("hypothesizes the billing identity consequence as uncertain", async () => {
    expect(report.uncertain.map((item) => item.ruleId)).toContain("BILLING_IDENTITY_H1");
    const hypothesis = report.uncertain.find((item) => item.ruleId === "BILLING_IDENTITY_H1");
    expect(hypothesis?.confidence.band).toBe("low");
    expect(report.checklist.some((step) => step.includes("Stripe customers"))).toBe(true);
  });
});

describe("environment variable (docs/08 worked report)", () => {
  it("reports a new secret missing from the example", async () => {
    const report = await analyze(envVar());
    expect(report.missing).toHaveLength(1);
    const item = report.missing[0];
    expect(item?.ruleId).toBe("ENV_EXAMPLE_001");
    expect(item?.title).toContain("PAYMENT_WEBHOOK_SECRET");
    expect(item?.confidence.band).toBe("high");
    expect(report.checklist.some((step) => step.includes("PAYMENT_WEBHOOK_SECRET"))).toBe(true);
  });

  it.each([".env.sample", ".env.template", ".env.local.example", ".env.defaults"])(
    "reports a missing key with evidence from %s",
    async (path) => {
      const input = envVarWithoutExample();
      const report = await analyze({ ...input, files: [...input.files, { path, content: "UNRELATED=\n" }] });
      const finding = report.missing.find((item) => item.ruleId === "ENV_EXAMPLE_001");
      expect(finding?.evidence.some((item) => item.path === path)).toBe(true);
      expect(finding?.nextStep).toContain(path);
    },
  );

  it("uses the first available inventory, even if empty, unless explicitly overridden", async () => {
    const input = envVarWithoutExample();
    const files = [
      ...input.files,
      { path: ".env.defaults", content: "PAYMENT_WEBHOOK_SECRET=\n" },
      { path: ".env.local.example", content: "PAYMENT_WEBHOOK_SECRET=\n" },
      { path: ".env.template", content: "PAYMENT_WEBHOOK_SECRET=\n" },
      { path: ".env.sample", content: "" },
      { path: ".env.example", content: "PAYMENT_WEBHOOK_SECRET=\n" },
    ];
    expect((await analyze({ ...input, files })).missing).toHaveLength(0);
    const fallbackFiles = files.filter((file) => file.path !== ".env.example");
    const fallback = await analyze({ ...input, files: fallbackFiles });
    expect(fallback.missing.find((item) => item.ruleId === "ENV_EXAMPLE_001")?.nextStep).toContain(".env.sample");
    const explicit = await analyze({ ...input, files: fallbackFiles, exampleEnvPath: ".env.template" });
    expect(explicit.missing.some((item) => item.ruleId === "ENV_EXAMPLE_001")).toBe(false);
    const missing = await analyze({ ...input, files: fallbackFiles, exampleEnvPath: "missing.inventory" });
    expect(missing.unknown.some((item) => item.detail.includes("missing.inventory is missing or unreadable"))).toBe(true);
  });

  it("records webhook behavior as Unknown, never asserted", async () => {
    const report = await analyze(envVar());
    const webhook = report.unknown.find((item) => item.detail.includes("PAYMENT_WEBHOOK_SECRET"));
    expect(webhook).toBeDefined();
    expect(report.uncertain.filter((item) => item.ruleId === "BILLING_IDENTITY_H1")).toHaveLength(0);
  });

  it("records an unreadable example as Unknown, not Missing", async () => {
    const report = await analyze(envVarWithoutExample());
    expect(report.missing.filter((item) => item.ruleId === "ENV_EXAMPLE_001")).toHaveLength(0);
    const coverage = report.unknown.find((item) => item.category === "coverage");
    expect(coverage?.detail).toContain(".env.example");
  });

  it("publishes deterministic results alone when enrichment is off", async () => {
    const report = await analyze(envVar(), { enrichment: false });
    expect(report.uncertain).toHaveLength(0);
    expect(report.coverage.notes.some((note) => note.startsWith("Enrichment:"))).toBe(false);
  });
});

describe("role enum mismatch", () => {
  it("reports the schema/UI conflict with both contracts as evidence", async () => {
    const report = await analyze(roleEnum());
    expect(report.conflicting).toHaveLength(1);
    const item = report.conflicting[0];
    expect(item?.ruleId).toBe("PRISMA_ENUM_001");
    expect(item?.severity).toBe("high");
    const paths = (item?.evidence ?? []).map((entry) => entry.path);
    expect(paths).toContain("db/schema.prisma");
    expect(paths).toContain("components/team/role-select.tsx");
  });
});

describe("deliberate option lists", () => {
  const band = async (list: string) =>
    (await analyze({ files: [{ path: "schema.prisma", content: "enum Status {\n  PAID\n  SHIPPED\n  CANCELLED\n}\n" }], changes: [{ path: "lib/open.ts", base: null, head: `export const OPEN = ${list};\n` }] }, { enrichment: false })).conflicting[0]?.confidence.band;

  it("is sure about a value the schema lacks, and less sure about one left out", async () => {
    expect(await band('["PAID", "RETURNED"]')).toBe("high");
    expect(await band('["PAID", "SHIPPED"]')).toBe("medium");
  });
});

describe("export breakage (rule family 4)", () => {
  it("reports a removed export with a base-side citation", async () => {
    const report = await analyze(exportRename());
    const items = report.missing.filter((item) => item.ruleId === "EXPORT_BREAKAGE_001");
    expect(items).toHaveLength(1);
    expect(items[0]?.severity).toBe("high");
    expect(items[0]?.evidence.some((entry) => entry.baseSide === true)).toBe(true);
    expect(report.affected.some((item) => item.path === "app/settings/page.tsx")).toBe(true);
  });

  it("stays silent when the importer follows the rename", async () => {
    const report = await analyze(exportRenameClean());
    expect(report.missing.filter((item) => item.ruleId === "EXPORT_BREAKAGE_001")).toHaveLength(0);
  });
});

describe("API contracts (rule family 2)", () => {
  it("conflicts on method mismatch and misses unknown routes", async () => {
    const report = await analyze(apiContracts());
    const method = report.conflicting.find((item) => item.ruleId === "API_METHOD_001");
    expect(method?.title).toContain("DELETE /api/team/123");
    const route = report.missing.find((item) => item.ruleId === "API_ROUTE_001");
    expect(route?.title).toContain("/api/ghost");
  });

  it("treats HEAD as handled when GET or HEAD is exported, and always treats OPTIONS as handled", async () => {
    const report = await analyze(
      {
        files: [
          {
            path: "app/api/users/route.ts",
            content: "export async function GET() { return new Response(); }\n",
          },
          {
            path: "app/api/ping/route.ts",
            content: "export async function HEAD() { return new Response(); }\n",
          },
          {
            path: "app/api/submit/route.ts",
            content: "export async function POST() { return new Response(); }\n",
          },
        ],
        changes: [
          {
            path: "lib/client.ts",
            base: null,
            head: [
              'fetch("/api/users", { method: "HEAD" });',
              'fetch("/api/users", { method: "OPTIONS" });',
              'fetch("/api/ping", { method: "HEAD" });',
              'fetch("/api/submit", { method: "OPTIONS" });',
              'fetch("/api/submit", { method: "HEAD" });',
            ].join("\n"),
          },
        ],
      },
      { enrichment: false },
    );
    const methodFindings = report.conflicting.filter((item) => item.ruleId === "API_METHOD_001");
    expect(methodFindings).toHaveLength(1);
    expect(methodFindings[0]?.title).toContain("HEAD /api/submit");
  });
});

describe("which route answers", () => {
  const files = [
    { path: "app/api/cart/[id]/route.ts", content: "export async function GET() {}\nexport async function DELETE() {}\n" },
    { path: "app/api/cart/clear/route.ts", content: "export async function POST() {}\n" },
    { path: "app/api/[...rest]/route.ts", content: "export async function PUT() {}\n" },
  ];
  const conflicts = async (call: string) =>
    (await analyze({ files, changes: [{ path: "client/cart.ts", base: null, head: `export const go = (id: string) => ${call};\n` }] }, { enrichment: false })).conflicting.map((item) => item.evidence[1]?.path);

  it("sends a literal URL to the most specific route", async () => {
    expect(await conflicts('fetch("/api/cart/clear", { method: "POST" })')).toEqual([]);
    expect(await conflicts('fetch("/api/cart/clear", { method: "GET" })')).toEqual(["app/api/cart/clear/route.ts"]);
    expect(await conflicts('fetch("/api/cart/42", { method: "PUT" })')).toEqual(["app/api/cart/[id]/route.ts"]);
    expect(await conflicts('fetch("/api/other/42", { method: "PUT" })')).toEqual([]);
  });

  it("accepts a built URL when one of the routes it could reach handles the method", async () => {
    expect(await conflicts('fetch(`/api/cart/${id}`, { method: "DELETE" })')).toEqual([]);
    expect((await conflicts('fetch(`/api/cart/${id}`, { method: "PATCH" })')).length).toBeGreaterThan(0);
  });
});

describe("unknowns and budgets", () => {
  it("records dynamic import targets as Unknown", async () => {
    const report = await analyze(dynamicImport());
    expect(report.unknown.some((item) => item.category === "dynamic")).toBe(true);
    expect(report.missing).toHaveLength(0);
  });

  it("bounds traversal at depth three", async () => {
    const report = await analyze(importChain());
    const depths = new Map(report.affected.map((item) => [item.path, item.depth]));
    expect(depths.get("d.ts")).toBe(1);
    expect(depths.get("c.ts")).toBe(2);
    expect(depths.get("b.ts")).toBe(3);
    expect(depths.has("a.ts")).toBe(false);
    expect(report.coverage.traversalTruncated).toBe(false);
  });

  it("publishes at most 20 findings and retains counts", async () => {
    const report = await analyze(manyUntested(25));
    expect(report.coverage.totalCandidates).toBe(25);
    expect(report.coverage.publishedFindings).toBe(20);
    expect(report.untested).toHaveLength(20);
    expect(report.coverage.notes.some((note) => note.includes("5 additional findings"))).toBe(true);
  });

  it("marks skipped files and stays partial, never silent", async () => {
    const report = await analyze({
      files: [{ path: "assets/logo.png", content: "binary" }],
      changes: [
        {
          path: "lib/ok.ts",
          base: null,
          head: "export const value = 1;\n",
        },
      ],
    });
    expect(report.coverage.completeness).toBe("partial");
    expect(report.unknown.some((item) => item.category === "skipped")).toBe(true);
  });
});

describe("ranking and dedupe", () => {
  it("orders high severity before medium before low", () => {
    const ranked = rankFindings([
      finding({ fingerprint: "b", severity: "low" }),
      finding({ fingerprint: "a", severity: "high" }),
      finding({ fingerprint: "c", severity: "medium" }),
    ]);
    expect(ranked.map((item) => item.fingerprint)).toEqual(["a", "c", "b"]);
  });

  it("deduplicates by fingerprint", () => {
    const first = finding({ fingerprint: "same" });
    expect(dedupeFindings([first, finding({ fingerprint: "same" })])).toHaveLength(1);
  });
});

describe("extraction units", () => {
  it("maps App Router files to patterns", () => {
    expect(toRoutePattern("app/api/team/[id]/route.ts")).toBe("/api/team/:id");
    expect(toRoutePattern("app/page.tsx")).toBe("/");
    expect(toRoutePattern("app/team/settings.tsx")).toBeNull();
    expect(toRoutePattern("lib/format.ts")).toBeNull();
  });

  it("maps Pages Router API files to patterns with shared segment mapping", () => {
    expect(toRoutePattern("pages/api/users.ts")).toBe("/api/users");
    expect(toRoutePattern("pages/api/users/index.ts")).toBe("/api/users");
    expect(toRoutePattern("pages/api/index.ts")).toBe("/api");
    expect(toRoutePattern("pages/api/index/foo.ts")).toBe("/api/index/foo");
    expect(toRoutePattern("src/pages/api/users/[id].ts")).toBe("/api/users/:id");
    expect(toRoutePattern("pages/api/docs/[...slug].mts")).toBeNull();
    expect(toRoutePattern("pages/api/docs/[[...slug]].mjs")).toBeNull();
    expect(toRoutePattern("pages/api/health.cjs")).toBeNull();
    expect(toRoutePattern("pages/api/ping.cts")).toBeNull();
    const extended = ["ts", "tsx", "js", "jsx", "mts", "cts", "mjs", "cjs"];
    expect(toRoutePattern("pages/api/docs/[...slug].mts", extended)).toBe("/api/docs/:slug+");
    expect(toRoutePattern("pages/api/docs/[[...slug]].mjs", extended)).toBe("/api/docs/:slug*");
    expect(toRoutePattern("pages/api/health.cjs", extended)).toBe("/api/health");
    expect(toRoutePattern("pages/api/ping.cts", extended)).toBe("/api/ping");
  });

  it("recognizes Pages Router API routes in analyze() without false API_ROUTE_001", async () => {
    const cases = [
      { routePath: "pages/api/users.ts", url: "/api/users" },
      { routePath: "pages/api/users/index.ts", url: "/api/users" },
      { routePath: "src/pages/api/users/[id].ts", url: "/api/users/42" },
    ];
    for (const { routePath, url } of cases) {
      const clientContent = `export async function load() { await fetch("${url}"); await fetch("/api/does-not-exist"); }`;
      const report = await analyze({
        files: [
          {
            path: routePath,
            content: "export default function handler(req: unknown, res: unknown) { return res; }",
          },
          {
            path: "src/client.ts",
            content: clientContent,
          },
        ],
        changes: [
          {
            path: "src/client.ts",
            base: null,
            head: clientContent,
          },
        ],
      }, { enrichment: false });
      const routeFindings = report.missing.filter((item) => item.ruleId === "API_ROUTE_001");
      expect(routeFindings.some((item) => item.title.includes(url))).toBe(false);
      expect(routeFindings.some((item) => item.title.includes("/api/does-not-exist"))).toBe(true);
    }
  });

  it("matches Pages Router catch-all fetches in analyze()", async () => {
    const clientContent = [
      'fetch("/api/docs/intro");',
      'fetch("/api/docs/guides/setup");',
      'fetch("/api/files");',
      'fetch("/api/files/a/b");',
      'fetch("/api/docs");',
    ].join("\n");
    const report = await analyze({
      files: [
        { path: "pages/api/docs/[...slug].ts", content: "export default function handler() {}\n" },
        { path: "pages/api/files/[[...path]].ts", content: "export default function handler() {}\n" },
        { path: "src/client.ts", content: clientContent },
      ],
      changes: [{ path: "src/client.ts", base: null, head: clientContent }],
    }, { enrichment: false });
    const routeFindings = report.missing.filter((item) => item.ruleId === "API_ROUTE_001");
    expect(routeFindings.map((item) => item.title)).toEqual(["No route matches /api/docs"]);
  });

  it("keeps a non-trailing index segment in Pages Router patterns", async () => {
    const clientContent = ['fetch("/api/index/foo");', 'fetch("/api/foo");'].join("\n");
    const report = await analyze({
      files: [
        { path: "pages/api/index/foo.ts", content: "export default function handler() {}\n" },
        { path: "src/client.ts", content: clientContent },
      ],
      changes: [{ path: "src/client.ts", base: null, head: clientContent }],
    }, { enrichment: false });
    const routeFindings = report.missing.filter((item) => item.ruleId === "API_ROUTE_001");
    expect(routeFindings.map((item) => item.title)).toEqual(["No route matches /api/foo"]);
  });

  it("ignores .mts/.mjs/.cts/.cjs routes without pageExtensions and recognizes them when configured", async () => {
    const clientContent = [
      'fetch("/api/health");',
      'fetch("/api/ping");',
      'fetch("/api/echo");',
      'fetch("/api/legacy");',
      'fetch("/api/nope");',
    ].join("\n");
    const routeFiles = [
      { path: "pages/api/health.mts", content: "export default function handler() {}\n" },
      { path: "pages/api/ping.mjs", content: "export default function handler() {}\n" },
      { path: "pages/api/echo.cts", content: "export default function handler() {}\n" },
      { path: "pages/api/legacy.cjs", content: "module.exports = function handler() {};\n" },
      { path: "src/client.ts", content: clientContent },
    ];
    const defaultReport = await analyze({
      files: routeFiles,
      changes: [{ path: "src/client.ts", base: null, head: clientContent }],
    }, { enrichment: false });
    expect(defaultReport.missing.filter((item) => item.ruleId === "API_ROUTE_001").map((item) => item.title).sort()).toEqual([
      "No route matches /api/echo",
      "No route matches /api/health",
      "No route matches /api/legacy",
      "No route matches /api/nope",
      "No route matches /api/ping",
    ]);

    const configuredReport = await analyze({
      files: [
        {
          path: "next.config.ts",
          content: 'export default { pageExtensions: ["ts", "tsx", "mts", "mjs", "cts", "cjs"] };\n',
        },
        ...routeFiles,
      ],
      changes: [{ path: "src/client.ts", base: null, head: clientContent }],
    }, { enrichment: false });
    const routeFindings = configuredReport.missing.filter((item) => item.ruleId === "API_ROUTE_001");
    expect(routeFindings.map((item) => item.title)).toEqual(["No route matches /api/nope"]);
    expect(configuredReport.unknown).toHaveLength(0);
  });

  it("treats a method-less Pages Router handler as handling any method", async () => {
    const clientContent = 'fetch("/api/users", { method: "POST" });\nfetch("/api/users", { method: "DELETE" });\n';
    const report = await analyze({
      files: [
        { path: "pages/api/users.ts", content: "export default function handler() {}\n" },
        { path: "src/client.ts", content: clientContent },
      ],
      changes: [{ path: "src/client.ts", base: null, head: clientContent }],
    }, { enrichment: false });
    expect(report.missing.filter((item) => item.ruleId === "API_ROUTE_001")).toHaveLength(0);
    expect(report.conflicting.filter((item) => item.ruleId === "API_METHOD_001")).toHaveLength(0);
  });

  it("matches fetched URLs against patterns", () => {
    expect(matchRoute("/api/team/:id", "/api/team/123")).toBe(true);
    expect(matchRoute("/api/team/:id", "/api/team/123/members")).toBe(false);
    expect(matchRoute("/api/team/:id", "/api/team/123?tab=billing")).toBe(true);
  });

  it("parses example inventories", () => {
    const names = parseEnvExample("# comment\nSTRIPE_KEY=\nexport DATABASE_URL=postgres\n\nEMPTY\n");
    expect([...names.keys()]).toEqual(["STRIPE_KEY", "DATABASE_URL"]);
  });

  it("resolves relative imports and @/ aliases", () => {
    const known = new Set(["lib/auth.ts", "app/login/page.tsx"]);
    expect(resolveImport("app/login/page.tsx", "../../lib/auth", known)).toBe("lib/auth.ts");
    expect(resolveImport("app/login/page.tsx", "@/lib/auth", known)).toBe("lib/auth.ts");
    expect(resolveImport("app/login/page.tsx", "./missing", known)).toBeNull();
    expect(resolveImport("app/login/page.tsx", "react", known)).toBeNull();
  });
});
