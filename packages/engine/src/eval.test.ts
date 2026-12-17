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
  exportBarrelPartlyResolved,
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
