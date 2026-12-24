/**
 * Fixture eval harness (docs/16): per-scenario expectations over rule
 * identity plus a false-positive proxy — no high-severity finding outside
 * the expected set. Thresholds live here, separate from unit tests, so
 * quality regressions fail loudly with scenario attribution.
 */
import { describe, expect, it } from "vitest";
import { analyze } from "./index";
import {
  apiContracts,
  authMigration,
  envVar,
  exportBarrel,
  exportBarrelAmbiguous,
  exportBarrelDefault,
  exportBarrelLocalReexportOrigin,
  exportBarrelPartlyResolved,
  exportBarrelReexportOrigin,
  exportBarrelStillProvided,
  exportBarrelUnresolved,
  exportRename,
  importChain,
  manyUntested,
  roleEnum,
  subpathImportBreakage,
} from "./fixtures";
import type { AnalysisInput } from "./types";

interface EvalCase {
  name: string;
  input: () => AnalysisInput;
  /** Rule IDs that must appear somewhere in the report. */
  expected: string[];
  /** High-severity rule IDs allowed beyond `expected` (empty = none). */
  allowedHigh: string[];
}

const CASES: EvalCase[] = [
  {
    name: "auth-migration",
    input: authMigration,
    expected: ["AUTH_BOUNDARY_001", "BILLING_IDENTITY_H1"],
    allowedHigh: [],
  },
  {
    name: "env-var",
    input: envVar,
    expected: ["ENV_EXAMPLE_001"],
    allowedHigh: [],
  },
  {
    name: "role-enum",
    input: roleEnum,
    expected: ["PRISMA_ENUM_001"],
    allowedHigh: [],
  },
  {
    name: "export-rename",
    input: exportRename,
    expected: ["EXPORT_BREAKAGE_001"],
    allowedHigh: [],
  },
  {
    name: "subpath-import-breakage",
    input: subpathImportBreakage,
    expected: ["EXPORT_BREAKAGE_001"],
    allowedHigh: [],
  },
  {
    name: "export-barrel",
    input: exportBarrel,
    expected: ["EXPORT_BREAKAGE_001"],
    allowedHigh: [],
  },
  {
    name: "export-barrel-still-provided",
    input: exportBarrelStillProvided,
    expected: [],
    allowedHigh: [],
  },
  {
    name: "export-barrel-unresolved",
    input: exportBarrelUnresolved,
    expected: [],
    allowedHigh: [],
  },
  {
    name: "export-barrel-default",
    input: exportBarrelDefault,
    expected: [],
    allowedHigh: [],
  },
  {
    name: "export-barrel-partly-resolved",
    input: exportBarrelPartlyResolved,
    expected: [],
    allowedHigh: [],
  },
  {
    name: "export-barrel-ambiguous",
    input: exportBarrelAmbiguous,
    expected: ["EXPORT_BREAKAGE_001"],
    allowedHigh: [],
  },
  {
    name: "export-barrel-reexport-origin",
    input: exportBarrelReexportOrigin,
    expected: [],
    allowedHigh: [],
  },
  {
    name: "export-barrel-local-reexport-origin",
    input: exportBarrelLocalReexportOrigin,
    expected: [],
    allowedHigh: [],
  },
  {
    name: "api-contracts",
    input: apiContracts,
    expected: ["API_METHOD_001", "API_ROUTE_001"],
    allowedHigh: [],
  },
  {
    name: "import-chain",
    input: importChain,
    expected: [],
    allowedHigh: [],
  },
  {
    name: "many-untested",
    input: () => manyUntested(25),
    expected: ["TEST_COVERAGE_001"],
    allowedHigh: [],
  },
];

describe("fixture eval", () => {
  for (const kase of CASES) {
    it(`${kase.name}: expected findings present, no unexpected high severity`, async () => {
      const report = await analyze(kase.input());
      const all = [...report.missing, ...report.conflicting, ...report.uncertain, ...report.untested, ...report.actionRequired];
      const rules = new Set(all.map((finding) => finding.ruleId));
      for (const ruleId of kase.expected) {
        expect(rules.has(ruleId), `expected ${ruleId} in ${kase.name}`).toBe(true);
      }
      const allowed = new Set([...kase.expected, ...kase.allowedHigh]);
      const unexpectedHigh = all.filter(
        (finding) => finding.severity === "high" && !allowed.has(finding.ruleId),
      );
      expect(
        unexpectedHigh.map((finding) => finding.ruleId),
        `unexpected high-severity findings in ${kase.name}`,
      ).toEqual([]);
    });
  }

  it("export-barrel-unresolved: an unresolvable barrel is unknown, not silent", async () => {
    const report = await analyze(exportBarrelUnresolved());
    expect(report.unknown.length).toBeGreaterThan(0);
  });

  it("export-barrel-partly-resolved: barrel with changed file and unresolved local edge stays unknown", async () => {
    const report = await analyze(exportBarrelPartlyResolved());
    expect(report.missing.filter((f) => f.ruleId === "EXPORT_BREAKAGE_001")).toEqual([]);
    expect(report.unknown.length).toBeGreaterThan(0);
  });

  it("export-barrel-ambiguous: conflicting star targets do not hide removed export from outer barrel", async () => {
    const report = await analyze(exportBarrelAmbiguous());
    const breakages = report.missing.filter((f) => f.ruleId === "EXPORT_BREAKAGE_001");
    expect(breakages).toHaveLength(1);
    expect(breakages[0].evidence[0].path).toBe("app/page.tsx");
  });

  it.each([
    ["direct", 'export { bar as foo } from "./middle";\n'],
    ["local", 'export { renamed as foo };\nimport { bar as renamed } from "./middle";\n'],
  ])("export-barrel-reexport-origin: renaming through a %s export preserves the origin", async (_case, forward) => {
    const input = exportBarrelReexportOrigin(forward);
    input.files.push({ path: "lib/middle.ts", content: 'export { foo as bar } from "./b";\n' });
    const report = await analyze(input);
    expect(report.missing.filter((f) => f.ruleId === "EXPORT_BREAKAGE_001")).toEqual([]);
    expect(report.unknown).toEqual([]);
  });

  it.each([
    ["shared", 'export { default as foo } from "./origin";', []],
    ["distinct", 'export { default as foo } from "./other";', ["app/page.tsx"]],
    ["shared imported", 'import foo from "./origin"; export { foo };', []],
    ["distinct imported", 'import foo from "./other"; export { foo };', ["app/page.tsx"]],
  ])("export-barrel-reexport-origin: %s default bindings re-exported as foo", async (_case, forward, expected) => {
    const input = exportBarrelReexportOrigin(forward, 'export { default as foo } from "./origin";\n');
    const content = "export default function greet() { return 'hi'; }\n";
    input.files.push({ path: "lib/origin.ts", content }, { path: "lib/other.ts", content });
    const report = await analyze(input);
    const breakages = report.missing.filter((f) => f.ruleId === "EXPORT_BREAKAGE_001");
    expect(breakages.map((f) => f.evidence[0].path)).toEqual(expected);
    expect(report.unknown).toEqual([]);
  });

  it.each([
    ["different bindings in one module", 'export { other as foo } from "./b";', "export const foo = 1, other = 2;"],
    ["unresolved targets", 'export { foo } from "./generated";', 'export { foo } from "./generated";'],
    ["a named cycle", 'export { foo } from "./b";', 'export { foo } from "./fwd";'],
    [
      "a different imported binding",
      'import { other } from "./b"; export { other as foo };',
      "export const foo = 1, other = 2;",
    ],
    [
      "unresolved imports",
      'import { foo } from "./generated"; export { foo };',
      'import { foo } from "./generated"; export { foo };',
    ],
    ["an import cycle", 'import { foo } from "./b"; export { foo };', 'import { foo } from "./fwd"; export { foo };'],
  ])("export-barrel-reexport-origin: keep %s ambiguous", async (_case, forward, source) => {
    const report = await analyze(exportBarrelReexportOrigin(forward, source));
    const breakages = report.missing.filter((f) => f.ruleId === "EXPORT_BREAKAGE_001");
    expect(breakages.map((f) => f.evidence[0].path)).toEqual(["app/page.tsx"]);
  });

  it("export-rename: one finding lists every file that still imports the name", async () => {
    const importers = (count: number) => Array.from({ length: count }, (_, index) => ({ path: `app/${index}.ts`, content: 'import { oldHelper } from "../lib/format";\n' }));
    const breakage = async (count: number) => {
      const input = exportRename();
      const report = await analyze({ ...input, files: importers(count) });
      const found = report.missing.filter((f) => f.ruleId === "EXPORT_BREAKAGE_001");
      expect(found).toHaveLength(1);
      return found[0];
    };
    const one = await breakage(1);
    const three = await breakage(3);
    // Saved decisions are matched by fingerprint, so it cannot depend on the importers.
    expect(three.fingerprint).toBe(one.fingerprint);
    expect(one.title).toBe("oldHelper was removed but is still imported");
    expect(three.title).toBe("oldHelper was removed but is still imported by 3 files");
    expect(three.evidence.map((item) => item.path)).toEqual(["app/0.ts", "app/1.ts", "app/2.ts", "lib/format.ts"]);
    expect(three.explanation).toContain("app/0.ts, app/1.ts, app/2.ts");
    const many = await breakage(80);
    expect(many.title).toContain("by 80 files");
    expect(many.evidence).toHaveLength(51);
    expect(many.explanation).toContain("and 75 more files");
  });

  it("export-rename: groups files that name the removed exports in a different order", async () => {
    const report = await analyze({
      changes: [{ path: "lib/a.ts", base: "export const one = 1, two = 2;\n", head: "export const three = 3;\n" }],
      files: [
        { path: "app/x.ts", content: 'import { two, one } from "../lib/a";\n' },
        { path: "app/y.ts", content: 'import { one, two } from "../lib/a";\n' },
      ],
    });
    const breakages = report.missing.filter((f) => f.ruleId === "EXPORT_BREAKAGE_001");
    expect(breakages.map((f) => f.title)).toEqual(["two, one was removed but is still imported by 2 files"]);
  });

  it("export-barrel-default: star barrel ignores default while direct default import still fails", async () => {
    const barrelOnly = await analyze(exportBarrelDefault());
    expect(barrelOnly.missing.filter((f) => f.ruleId === "EXPORT_BREAKAGE_001")).toEqual([]);
    expect(barrelOnly.unknown).toEqual([]);

    const base = exportBarrelDefault();
    const withDirect = await analyze({
      ...base,
      files: [
        ...base.files,
        {
          path: "app/direct.tsx",
          content: 'import greet from "../lib/a";\n\nexport default function Direct() {\n  return greet();\n}\n',
        },
      ],
    });
    const breakages = withDirect.missing.filter((f) => f.ruleId === "EXPORT_BREAKAGE_001");
    expect(breakages).toHaveLength(1);
    expect(breakages[0].evidence[0].path).toBe("app/direct.tsx");
  });

  it("subpath-import-breakage: reports EXPORT_BREAKAGE_001 for a #lib/a importer", async () => {
    const report = await analyze(subpathImportBreakage());
    const breakages = report.missing.filter((f) => f.ruleId === "EXPORT_BREAKAGE_001");
    expect(breakages).toHaveLength(1);
    expect(breakages[0]?.evidence[0]?.path).toBe("src/app/page.tsx");
    expect(report.unknown.filter((u) => u.category === "unresolved")).toEqual([]);
  });

  it("caps published output on the noisy fixture", async () => {
    const report = await analyze(manyUntested(25));
    expect(report.coverage.publishedFindings).toBeLessThanOrEqual(20);
  });
});
