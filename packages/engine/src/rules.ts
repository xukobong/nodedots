/**
 * Deterministic rule families (docs/04, docs/08).
 * Each rule declares ID/version, prerequisites, and severity logic, and
 * returns satisfied / violated / unknown / not-applicable before any
 * finding is constructed. Rules never guess: inconclusive scope yields
 * Unknown, and naming proximity is labeled weaker evidence (docs/09).
 */

import { type Evidence, type Finding, type RuleOutcome, type UnknownItem } from "./types";
import { type ExportDef, type ExtractedFile, type PrismaEnum, type RouteDef, matchRoute, servingRoutes } from "./extract";

export const RULE_VERSION = "1";

export interface ChangedEntry {
  path: string;
  kind: "added" | "modified" | "removed";
}

export interface TestAssociation {
  strong: boolean;
  via: string;
}

export interface RuleContext {
  /** Head extraction for every analyzed file (changed + unchanged). */
  /** Head extraction for every analyzed file (changed + unchanged). */
  head: Map<string, ExtractedFile>;
  /** Base extraction for changed files only. */
  base: Map<string, ExtractedFile>;
  changes: ChangedEntry[];
  /** Null when the example inventory is missing or unreadable. */
  exampleNames: Map<string, number> | null;
  examplePath: string;
  enums: PrismaEnum[];
  routes: RouteDef[];
  testAssoc: Map<string, TestAssociation>;
  /** Newly referenced env names: name → referencing spans. */
  newEnvRefs: Map<string, { path: string; line: number }[]>;
  dynamicLines: { path: string; line: number }[];
  unresolvedImports: { path: string; specifier: string; line: number }[];
}

export interface RuleResult {
  outcome: RuleOutcome;
  findings: Finding[];
  unknown: UnknownItem[];
}

const noResult: RuleResult = { outcome: "not-applicable", findings: [], unknown: [] };

function fingerprint(ruleId: string, entity: string): string {
  return `${ruleId}:${entity}`;
}

function envEvidence(spans: { path: string; line: number }[], examplePath: string, checked: string): Evidence[] {
  const evidence: Evidence[] = spans.map((span) => ({
    path: span.path,
    startLine: span.line,
    endLine: span.line,
    origin: "rule" as const,
    note: "Literal environment reference introduced by this change.",
  }));
  evidence.push({
    path: examplePath,
    startLine: 1,
    endLine: 1,
    origin: "rule",
    note: checked,
  });
  return evidence;
}

/**
 * ENV_EXAMPLE_001 — newly referenced environment names absent from the
 * checked example configuration (docs/08 worked rule). A fully read
 * inventory with no match is Missing; an unreadable example is Uncertain.
 */
export function envExampleRule(ctx: RuleContext): RuleResult {
  if (ctx.newEnvRefs.size === 0) return noResult;
  if (ctx.exampleNames === null) {
    return {
      outcome: "unknown",
      findings: [],
      unknown: [
        {
          category: "coverage",
          detail: `New environment references could not be checked: ${ctx.examplePath} is missing or unreadable.`,
          paths: [...ctx.newEnvRefs.keys()],
        },
      ],
    };
  }
  const findings: Finding[] = [];
  for (const [name, spans] of ctx.newEnvRefs) {
    if (ctx.exampleNames.has(name)) continue;
    const files = [...new Set(spans.map((span) => span.path))].join(", ");
    findings.push({
      fingerprint: fingerprint("ENV_EXAMPLE_001", name),
      ruleId: "ENV_EXAMPLE_001",
      ruleVersion: RULE_VERSION,
      state: "MISSING",
      facet: "MISSING",
      severity: "medium",
      confidence: {
        band: "high",
        explanation: `Literal reference with a fully parsed ${ctx.examplePath} inventory (${ctx.exampleNames.size} names) and no match.`,
      },
      origin: "rule",
      title: `${name} is referenced but not documented`,
      explanation: `This change references ${name} (${files}), but the checked example configuration contains no such name. Deployments using the example as a template will miss it.`,
      evidence: envEvidence(
        spans,
        ctx.examplePath,
        `Checked the full ${ctx.examplePath} inventory; no match for ${name}.`,
      ),
      nextStep: `Add ${name} to ${ctx.examplePath} (or record an explicit external-secret exception) before merging.`,
    });
  }
  return { outcome: findings.length > 0 ? "violated" : "satisfied", findings, unknown: [] };
}

/**
 * API_ROUTE_001 — fetched same-origin paths with no matching parsed route.
 * The expected route is absent, so the finding is Missing (docs/15: missing
 * needs an expected item plus adequately searched scope and absence).
 */
export function apiRouteRule(ctx: RuleContext): RuleResult {
  const findings: Finding[] = [];
  for (const [path, file] of ctx.head) {
    for (const fetch of file.fetches) {
      if (!fetch.url.startsWith("/")) continue;
      const matched = ctx.routes.some((route) => matchRoute(route.route, fetch.url));
      if (matched) continue;
      findings.push({
        fingerprint: fingerprint("API_ROUTE_001", `${path}:${fetch.url}`),
        ruleId: "API_ROUTE_001",
        ruleVersion: RULE_VERSION,
        state: "MISSING",
        facet: "MISSING",
        severity: "medium",
        confidence: {
          band: "high",
          explanation: `Literal fetch URL compared against ${ctx.routes.length} parsed route patterns; no pattern matches.`,
        },
        origin: "rule",
        title: `No route matches ${fetch.url}`,
        explanation: `${path} fetches ${fetch.url}, but no parsed Next.js route pattern matches it. The call may 404 or hit an unintended handler.`,
        evidence: [
          {
            path,
            startLine: fetch.line,
            endLine: fetch.line,
            origin: "rule",
            note: `Literal fetch of ${fetch.url}.`,
          },
        ],
        nextStep: `Add the missing route or correct the fetch URL before merging.`,
      });
    }
  }
  return { outcome: findings.length > 0 ? "violated" : "satisfied", findings, unknown: [] };
}

function isMethodHandled(methods: string[], method: string): boolean {
  if (methods.length === 0 || method === "OPTIONS") return true;
  if (methods.includes(method)) return true;
  return method === "HEAD" && methods.includes("GET");
}

/**
 * API_METHOD_001 — a fetched method the resolved route does not export.
 * Two grounded contracts disagree in the same resolved context: Conflict.
 */
export function apiMethodRule(ctx: RuleContext): RuleResult {
  const findings: Finding[] = [];
  for (const [path, file] of ctx.head) {
    for (const fetch of file.fetches) {
      if (!fetch.url.startsWith("/") || fetch.method === null) continue;
      const { method } = fetch, routes = servingRoutes(ctx.routes, fetch.url);
      // When several routes could answer, one that handles the method is enough.
      if (routes.some((route) => isMethodHandled(route.methods, method))) continue;
      for (const route of routes) {
        findings.push({
          fingerprint: fingerprint("API_METHOD_001", `${path}:${fetch.url}:${fetch.method}`),
          ruleId: "API_METHOD_001",
          ruleVersion: RULE_VERSION,
          state: "CONFLICTING",
          facet: "CONFLICTING",
          severity: "high",
          confidence: {
            band: "high",
            explanation: `Both contracts are parsed: the caller sends ${fetch.method} and the route exports ${route.methods.join(", ") || "no handlers"}.`,
          },
          origin: "rule",
          title: `${fetch.method} ${fetch.url} is not handled by the route`,
          explanation: `${path} sends ${fetch.method} to ${fetch.url}, but ${route.path} exports only ${route.methods.join(", ") || "no method handlers"}. The request cannot succeed as written.`,
          evidence: [
            {
              path,
              startLine: fetch.line,
              endLine: fetch.line,
              origin: "rule",
              note: `Literal ${fetch.method} request.`,
            },
            {
              path: route.path,
              startLine: route.methodLines[route.methods[0] ?? ""] ?? 1,
              endLine: route.methodLines[route.methods[0] ?? ""] ?? 1,
              origin: "rule",
              note: `Route exports: ${route.methods.join(", ") || "none"}.`,
            },
          ],
          nextStep: `Export a ${fetch.method} handler or change the caller to a supported method before merging.`,
        });
      }
    }
  }
  return { outcome: findings.length > 0 ? "violated" : "satisfied", findings, unknown: [] };
}

/**
 * Framework entry points whose behavior is exercised through the framework
 * (end-to-end or rendering tests) rather than unit tests that import them:
 * Next.js App Router special files, Pages Router pages (API routes stay
 * in scope), tool configuration, and declaration files.
 */
const FRAMEWORK_ENTRY = [
  /(^|\/)app\/(?:.+\/)?(page|layout|template|loading|error|global-error|not-found|default|sitemap|robots|manifest|opengraph-image|twitter-image|icon|apple-icon)\.(tsx?|jsx?)$/,
  /(^|\/)pages\/(?!api\/).+\.(tsx?|jsx?)$/,
  /(^|\/)[^/]+\.config\.(ts|mts|cts|js|mjs|cjs)$/,
  /\.d\.ts$/,
];

export function isFrameworkEntry(path: string): boolean {
  return FRAMEWORK_ENTRY.some((pattern) => pattern.test(path));
}

/** Importers name a default export "default", whatever its local name. */
export function importName(exp: { name: string; isDefault: boolean }): string {
  return exp.isDefault ? "default" : exp.name;
}

/** Export name → combined declaration hashes (overloads share a name). */
function exportHashes(file: ExtractedFile | undefined): Map<string, string> {
  const hashes = new Map<string, string>();
  for (const exp of file?.exports ?? []) {
    const name = importName(exp);
    hashes.set(name, `${hashes.get(name) ?? ""}${exp.hash}`);
  }
  return hashes;
}

/**
 * TEST_COVERAGE_001 — exports whose runtime behavior changed, with no
 * detected related test. State is Missing, facet is UNTESTED (docs/08).
 * Only value exports whose comment-free, reformatted declaration differs
 * from base count as changed: type-only, re-exported, comment, and
 * formatting edits do not. A test import is association; naming proximity
 * alone keeps confidence at medium and says so.
 */
export function testCoverageRule(ctx: RuleContext): RuleResult {
  const findings: Finding[] = [];
  for (const change of ctx.changes) {
    if (change.kind === "removed" || isFrameworkEntry(change.path)) continue;
    const file = ctx.head.get(change.path);
    if (!file || file.exports.length === 0) continue;
    const assoc = ctx.testAssoc.get(change.path);
    if (assoc?.strong) continue;
    const baseHashes = exportHashes(ctx.base.get(change.path));
    const headHashes = exportHashes(file);
    const changed = file.exports.filter(
      (exp) => exp.kind === "value" && baseHashes.get(importName(exp)) !== headHashes.get(importName(exp)),
    );
    if (changed.length === 0) continue;
    const symbols = [...new Set(changed.map((exp) => exp.name))];
    const listed = symbols.slice(0, 8).join(", ") + (symbols.length > 8 ? ` and ${symbols.length - 8} more` : "");
    const proximityNote = assoc
      ? `Naming proximity to ${assoc.via} is weaker evidence, not proof of behavior coverage.`
      : `No importing test and no naming-proximate test file were detected.`;
    const first = changed[0];
    findings.push({
      fingerprint: fingerprint("TEST_COVERAGE_001", change.path),
      ruleId: "TEST_COVERAGE_001",
      ruleVersion: RULE_VERSION,
      state: "MISSING",
      facet: "UNTESTED",
      severity: change.kind === "modified" ? "medium" : "low",
      confidence: {
        band: assoc ? "medium" : "high",
        explanation: assoc
          ? `Only naming proximity to ${assoc.via}; no test imports the changed file.`
          : "Supported extraction with a complete test inventory and no importing or proximate test.",
      },
      origin: "rule",
      title: `Changed ${change.kind === "modified" ? "behavior" : "symbols"} without a related test`,
      explanation: `${change.path} ${change.kind === "modified" ? "changes" : "adds"} ${listed}. ${proximityNote}`,
      evidence: [
        {
          path: change.path,
          startLine: first?.line ?? 1,
          endLine: first?.line ?? 1,
          origin: "rule",
          note: `${change.kind === "modified" ? "Changed" : "New"} export ${first?.name ?? ""} in ${change.kind} file.`,
        },
      ],
      nextStep: `Add a test covering the changed behavior in ${change.path} before merging.`,
    });
  }
  return { outcome: findings.length > 0 ? "violated" : "satisfied", findings, unknown: [] };
}

/** Imports shown as evidence of one removed export; the finding still states the full count. */
const MAX_LISTED_IMPORTS = 50;

/**
 * EXPORT_BREAKAGE_001 — removed or renamed exports still referenced by
 * head importers. Conclusive static name resolution is Missing; namespace
 * or side-effect imports that cannot resolve names are Uncertain.
 */
export function exportBreakageRule(
  ctx: RuleContext,
  resolve: (from: string, specifier: string) => string | null,
  isLocal: (from: string, specifier: string) => boolean = (_from, specifier) =>
    specifier.startsWith("."),
): RuleResult {
  const findings: Finding[] = [];
  const unknown: UnknownItem[] = [];

  // Star re-export edges (barrel -> modules it re-exports), resolved once.
  const starTargets = new Map<string, { specifier: string; resolved: string | null }[]>();
  for (const [filePath, file] of ctx.head) {
    if (file.starReexports.length > 0) {
      starTargets.set(
        filePath,
        file.starReexports.map((re) => ({ specifier: re.specifier, resolved: resolve(filePath, re.specifier) })),
      );
    }
  }
  // Modules reachable from `start` through star barrels, cycle-safe; an
  // edge that resolves nowhere marks the barrel unresolved.
  const closures = new Map<string, { modules: Set<string>; unresolved: boolean }>();
  const closureOf = (start: string): { modules: Set<string>; unresolved: boolean } => {
    let closure = closures.get(start);
    if (closure) return closure;
    const modules = new Set<string>();
    let unresolved = false;
    const seen = new Set([start]);
    const stack = [start];
    while (stack.length > 0) {
      const current = stack.pop() as string;
      for (const { specifier, resolved: target } of starTargets.get(current) ?? []) {
        if (target === null) {
          // A package re-export ("zod", "@prisma/client") cannot name a repo
          // file, so it never makes a barrel unresolved; only local ones do.
          if (isLocal(current, specifier)) unresolved = true;
        } else if (!seen.has(target)) {
          seen.add(target);
          modules.add(target);
          stack.push(target);
        }
      }
    }
    closure = { modules, unresolved };
    closures.set(start, closure);
    return closure;
  };
  // Each declaration in `head` has a stable ExportDef. Carry that same
  // object through aliases so even two bindings in one file stay distinct.
  // A null origin can't establish that two star paths supply the same binding.
  type Origin = ExportDef | null;
  const AMBIGUOUS = Symbol("ambiguous");
  const effectiveCache = new Map<string, Map<string, Origin>>();
  const computeEffectiveExports = (
    modPath: string,
    visiting: Set<string>,
  ): { map: Map<string, Origin>; hitCycle: boolean } => {
    const cached = effectiveCache.get(modPath);
    if (cached) return { map: cached, hitCycle: false };

    let hitCycle = false;
    visiting.add(modPath);
    const exportsFrom = (target: string | null) => {
      if (!target) return;
      if (visiting.has(target)) {
        hitCycle = true;
        return;
      }
      const child = computeEffectiveExports(target, visiting);
      if (child.hitCycle) hitCycle = true;
      return child.map;
    };

    // Explicit exports win over star exports, even if their origin is unknown.
    const effective = new Map<string, Origin>();
    for (const exp of ctx.head.get(modPath)?.exports ?? []) {
      const source = exp.reexport;
      const origin = source ? exportsFrom(resolve(modPath, source.specifier))?.get(source.name) ?? null : exp;
      effective.set(importName(exp), origin);
    }

    const viaStar = new Map<string, Origin | typeof AMBIGUOUS>();
    for (const { resolved: target } of starTargets.get(modPath) ?? []) {
      const child = exportsFrom(target);
      if (!child) continue;
      for (const [name, origin] of child) {
        if (name === "default" || effective.has(name)) continue;
        const prev = viaStar.get(name);
        if (prev === undefined) {
          viaStar.set(name, origin);
        } else if (origin === null || prev !== origin) {
          viaStar.set(name, AMBIGUOUS);
        }
      }
    }
    visiting.delete(modPath);

    for (const [name, origin] of viaStar) {
      if (origin !== AMBIGUOUS) effective.set(name, origin);
    }
    if (!hitCycle) effectiveCache.set(modPath, effective);
    return { map: effective, hitCycle };
  };
  const effectiveExportsOf = (modPath: string): Map<string, Origin> =>
    computeEffectiveExports(modPath, new Set()).map;

  for (const change of ctx.changes) {
    const baseFile = ctx.base.get(change.path);
    if (!baseFile || baseFile.exports.length === 0) continue;
    const baseNames = new Set(baseFile.exports.map(importName));
    const headFile = ctx.head.get(change.path);
    const headNames = new Set((headFile?.exports ?? []).map(importName));
    const removed = [...baseNames].filter((name) => !headNames.has(name));
    if (removed.length === 0) continue;

    const conclusive: { path: string; line: number; names: string[] }[] = [];
    const inconclusive: { path: string; line: number }[] = [];
    for (const [importerPath, importer] of ctx.head) {
      if (importerPath === change.path) continue;
      for (const named of importer.namedImports) {
        const resolved = resolve(importerPath, named.specifier);
        let viaBarrel: Set<string> | null = null;
        let barrelUnresolved = false;
        if (resolved !== change.path && resolved) {
          const closure = closureOf(resolved);
          barrelUnresolved = closure.unresolved;
          if (closure.modules.has(change.path)) viaBarrel = closure.modules;
        }
        // `export *` never forwards `default`, so paths through a star barrel cannot break on `default`.
        const effectiveRemoved =
          viaBarrel || barrelUnresolved ? removed.filter((name) => name !== "default") : removed;
        if (effectiveRemoved.length === 0) continue;
        if (resolved !== change.path && !viaBarrel) {
          const importsRemoved =
            named.names.includes("*") || named.names.some((name) => effectiveRemoved.includes(name));
          if (barrelUnresolved && importsRemoved) inconclusive.push({ path: importerPath, line: named.line });
          continue;
        }
        if (named.names.includes("*") || named.names.length === 0) {
          inconclusive.push({ path: importerPath, line: named.line });
        } else {
          const effectiveExports = viaBarrel ? effectiveExportsOf(resolved as string) : null;
          const hit = named.names.filter(
            (name) => effectiveRemoved.includes(name) && !(effectiveExports && effectiveExports.has(name)),
          );
          if (hit.length > 0) {
            // A barrel with an unresolved local edge may still get the removed name from that file.
            if (viaBarrel && barrelUnresolved) {
              inconclusive.push({ path: importerPath, line: named.line });
            } else {
              conclusive.push({ path: importerPath, line: named.line, names: hit });
            }
          }
        }
      }
    }

    // One finding per set of removed names, with every file that imports them.
    const broken = new Map<string, { names: string[]; hits: { path: string; line: number }[] }>();
    for (const { names, ...hit } of conclusive) {
      // Files can name the same exports in any order.
      const key = [...names].sort().join(",");
      const group = broken.get(key) ?? { names, hits: [] };
      group.hits.push(hit);
      broken.set(key, group);
    }
    for (const { names, hits } of broken.values()) {
      const importers = [...new Set(hits.map((hit) => hit.path))];
      const several = importers.length > 1;
      const listed = importers.length > 6 ? `${importers.slice(0, 5).join(", ")}, and ${importers.length - 5} more files` : importers.join(", ");
      const baseLine = baseFile.exports.find((exp) => names.includes(importName(exp)))?.line ?? 1;
      findings.push({
        fingerprint: fingerprint("EXPORT_BREAKAGE_001", `${change.path}:${names.join(",")}`),
        ruleId: "EXPORT_BREAKAGE_001",
        ruleVersion: RULE_VERSION,
        state: "MISSING",
        facet: "MISSING",
        severity: "high",
        confidence: {
          band: "high",
          explanation: "Conclusive static resolution: the importer names the removed export and the file still imports this path.",
        },
        origin: "rule",
        title: `${names.join(", ")} was removed but is still imported${several ? ` by ${importers.length} files` : ""}`,
        explanation: several
          ? `${change.path} no longer exports ${names.join(", ")}, but ${importers.length} files still import ${names.length > 1 ? "them" : "it"} from this path: ${listed}. The imports are broken.`
          : `${change.path} no longer exports ${names.join(", ")}, but ${listed} still imports ${names.length > 1 ? "them" : "it"} from this path. The import is broken.`,
        evidence: [
          ...hits.slice(0, MAX_LISTED_IMPORTS).map((hit) => ({
            path: hit.path,
            startLine: hit.line,
            endLine: hit.line,
            origin: "rule" as const,
            note: `Head importer references ${names.join(", ")}.`,
          })),
          {
            path: change.path,
            startLine: baseLine,
            endLine: baseLine,
            origin: "rule",
            baseSide: true,
            note: "Base export that no longer exists in head.",
          },
        ],
        nextStep: `Restore the export, update ${several ? `the ${importers.length} files that import it` : listed}, or confirm the removal is intentional before merging.`,
      });
    }
    if (inconclusive.length > 0 && conclusive.length === 0) {
      unknown.push({
        category: "unresolved",
        detail: `${change.path} removed exports (${removed.join(", ")}); namespace or side-effect importers cannot be resolved to names.`,
        paths: [...new Set(inconclusive.map((hit) => hit.path))],
      });
    }
  }
  if (findings.length > 0) return { outcome: "violated", findings, unknown };
  return { outcome: unknown.length > 0 ? "unknown" : "satisfied", findings, unknown };
}

/**
 * PRISMA_ENUM_001 — a UI option list that overlaps a parsed enum but
 * disagrees with it. Overlap is required first so unrelated string arrays
 * never flag (precision guard for the mapping check in docs/08).
 */
export function prismaEnumRule(ctx: RuleContext): RuleResult {
  const findings: Finding[] = [];
  for (const headEnum of ctx.enums) {
    for (const [path, file] of ctx.head) {
      for (const list of file.optionLists) {
        const shared = list.values.filter((value) => headEnum.values.includes(value));
        if (shared.length === 0) continue;
        const missingFromUi = headEnum.values.filter((value) => !list.values.includes(value));
        const extraInUi = list.values.filter((value) => !headEnum.values.includes(value));
        if (missingFromUi.length === 0 && extraInUi.length === 0) continue;
        const parts: string[] = [];
        if (extraInUi.length > 0) parts.push(`UI offers ${extraInUi.join(", ")} which the schema rejects`);
        if (missingFromUi.length > 0) parts.push(`schema allows ${missingFromUi.join(", ")} which the UI hides`);
        findings.push({
          fingerprint: fingerprint("PRISMA_ENUM_001", `${headEnum.name}:${path}:${list.line}`),
          ruleId: "PRISMA_ENUM_001",
          ruleVersion: RULE_VERSION,
          state: "CONFLICTING",
          facet: "CONFLICTING",
          severity: "high",
          confidence: {
            // A value the schema lacks is wrong. A shorter list can be deliberate.
            band: extraInUi.length > 0 ? "high" : "medium",
            explanation: `Both contracts are parsed: enum ${headEnum.name} (${headEnum.values.join(", ")}) and the UI list (${list.values.join(", ")}).${extraInUi.length > 0 ? "" : " The list may leave values out on purpose."}`,
          },
          origin: "rule",
          title: `Option list and ${headEnum.name} enum disagree`,
          explanation: `${parts.join("; ")}. A selection can fail validation or grant the wrong access.`,
          evidence: [
            {
              path: headEnum.path,
              startLine: headEnum.line,
              endLine: headEnum.line,
              origin: "rule",
              note: `Parsed enum ${headEnum.name}: ${headEnum.values.join(", ")}.`,
            },
            {
              path,
              startLine: list.line,
              endLine: list.line,
              origin: "rule",
              note: `Parsed option list: ${list.values.join(", ")}.`,
            },
          ],
          nextStep: `Align the UI options with the ${headEnum.name} enum before merging.`,
        });
      }
    }
  }
  return { outcome: findings.length > 0 ? "violated" : "satisfied", findings, unknown: [] };
}

const AUTH_BOUNDARY = /(^|\/)(middleware|auth|session|permission|role)s?(\.|_|\/|$)/i;

export function isAuthBoundary(path: string): boolean {
  return AUTH_BOUNDARY.test(path);
}

/**
 * AUTH_BOUNDARY_001 — an explicit review policy: auth-boundary changes
 * require manual review. Static analysis cannot verify runtime behavior,
 * so confidence stays medium with the limitation stated.
 */
export function authBoundaryRule(ctx: RuleContext): RuleResult {
  const findings: Finding[] = [];
  for (const change of ctx.changes) {
    if (!isAuthBoundary(change.path)) continue;
    findings.push({
      fingerprint: fingerprint("AUTH_BOUNDARY_001", change.path),
      ruleId: "AUTH_BOUNDARY_001",
      ruleVersion: RULE_VERSION,
      state: "ACTION_REQUIRED",
      facet: "AFFECTED",
      severity: "high",
      confidence: {
        band: "medium",
        explanation: "Policy trigger is a parsed path match; runtime auth behavior is outside supported extraction.",
      },
      origin: "rule",
      title: `Auth boundary changed: ${change.path}`,
      explanation: `This change touches an authentication or authorization boundary. Policy requires a human to review the auth consequences before merging.`,
      evidence: [
        {
          path: change.path,
          startLine: 1,
          endLine: 1,
          origin: "rule",
          note: `File-level change in a ${change.kind} auth-boundary file.`,
        },
      ],
      nextStep: `Manually review session handling, access checks, and provider behavior for ${change.path}.`,
    });
  }
  return { outcome: findings.length > 0 ? "violated" : "satisfied", findings, unknown: [] };
}
