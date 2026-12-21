/**
 * Module resolution for repository-local imports (docs/09).
 * Reads `tsconfig.json` / `jsconfig.json` files (`compilerOptions.paths`,
 * `baseUrl`, and relative `extends`) and `package.json` subpath `imports`
 * (`#...`) from the snapshot. Each file uses its nearest ancestor config.
 * Package `extends` (for example `@tsconfig/next`) and `include` scoping
 * are not followed. Without a config, `@/` maps to the repository root or
 * `src/`.
 */

import ts from "typescript";
import { normalizePath } from "./eligibility";

interface PathAlias {
  /** Text before `*` (or the whole pattern when there is no wildcard). */
  prefix: string;
  suffix: string;
  wildcard: boolean;
  /** Repository-relative target patterns. */
  targets: string[];
}

interface SubpathImport {
  /** Text before `*` (or the whole pattern when there is no wildcard). */
  prefix: string;
  suffix: string;
  wildcard: boolean;
  /** Repository-relative target patterns (derived from `./`-prefixed strings). */
  targets: string[];
  /** True when the entry maps to at least one external (non-relative) package specifier. */
  hasExternalTarget: boolean;
}

export interface ModuleConfig {
  /** Directory of the config file ("" for the repository root). */
  dir: string;
  path: string;
  /** Config kind; defaults to "tsconfig" when omitted. */
  kind?: "tsconfig" | "package";
  /** Repository-relative baseUrl, or null when unset. */
  baseUrl: string | null;
  aliases: PathAlias[];
  /** Parsed `package.json` `imports` entries, when `kind === "package"`. */
  subpathImports?: SubpathImport[];
}

export interface ModuleResolver {
  /** Repository path the specifier resolves to, or null. */
  resolve(from: string, specifier: string): string | null;
  /** Whether the specifier should resolve inside the repository. */
  isLocal(from: string, specifier: string): boolean;
}

const CONFIG_FILE = /(^|\/)(tsconfig|jsconfig)\.json$/;
const PACKAGE_FILE = /(^|\/)package\.json$/;
/** Config files plus shared bases they commonly extend (tsconfig.base.json) and package.json for subpath imports. */
const CONFIG_FAMILY = /(^|\/)((tsconfig|jsconfig)(\.[\w-]+)?|package)\.json$/;

export function isModuleConfigPath(path: string): boolean {
  return CONFIG_FILE.test(normalizePath(path));
}

export function isPackageConfigPath(path: string): boolean {
  return PACKAGE_FILE.test(normalizePath(path));
}

/** Files a snapshot should include so module resolution can read them. */
export function isModuleConfigFamilyPath(path: string): boolean {
  return CONFIG_FAMILY.test(normalizePath(path));
}

function dirname(path: string): string {
  const parts = normalizePath(path).split("/");
  parts.pop();
  return parts.join("/");
}

/** Join repository-relative segments; null when the result leaves the repository. */
export function joinPath(dir: string, relative: string): string | null {
  const resolved: string[] = [];
  for (const segment of [...dir.split("/"), ...relative.replace(/\\/g, "/").split("/")]) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      if (resolved.length === 0) return null;
      resolved.pop();
    } else {
      resolved.push(segment);
    }
  }
  return resolved.join("/");
}

interface RawOptions {
  baseUrl: string | null;
  paths: { patterns: Record<string, string[]>; dir: string } | null;
}

function readOptions(
  path: string,
  contents: Map<string, string>,
  seen: Set<string>,
): RawOptions {
  const empty: RawOptions = { baseUrl: null, paths: null };
  const text = contents.get(path);
  if (text === undefined || seen.has(path)) return empty;
  seen.add(path);
  const parsed = ts.parseConfigFileTextToJson(path, text);
  if (parsed.error !== undefined || typeof parsed.config !== "object" || parsed.config === null) return empty;
  const config = parsed.config as { extends?: unknown; compilerOptions?: Record<string, unknown> };
  const dir = dirname(path);

  // Parents first, so this file's options override them.
  let result = empty;
  const parents = typeof config.extends === "string" ? [config.extends] : Array.isArray(config.extends) ? config.extends : [];
  for (const parent of parents) {
    if (typeof parent !== "string" || !parent.startsWith(".")) continue;
    const target = joinPath(dir, parent.endsWith(".json") ? parent : `${parent}.json`);
    if (target === null) continue;
    const inherited = readOptions(target, contents, seen);
    result = {
      baseUrl: inherited.baseUrl ?? result.baseUrl,
      paths: inherited.paths ?? result.paths,
    };
  }

  const options = config.compilerOptions ?? {};
  if (typeof options.baseUrl === "string") {
    result = { ...result, baseUrl: joinPath(dir, options.baseUrl) };
  }
  if (typeof options.paths === "object" && options.paths !== null) {
    const patterns: Record<string, string[]> = {};
    for (const [pattern, targets] of Object.entries(options.paths as Record<string, unknown>)) {
      if (Array.isArray(targets)) patterns[pattern] = targets.filter((target): target is string => typeof target === "string");
    }
    result = { ...result, paths: { patterns, dir } };
  }
  return result;
}

/**
 * Condition preference for `package.json` conditional `imports` objects.
 * NodeDots analyzes repository source statically without executing a runtime,
 * so we prefer ESM/Node/default source targets in deterministic order:
 * `import` → `node` → `default` → `require` → `browser` → `types` (last, so
 * checked-in `.d.ts` files do not shadow `.ts` sources, while still resolving
 * when runtime conditions only point to excluded `dist/` output).
 * Unknown/custom conditions are ignored so unresolvable entries stay unknown
 * rather than guessed.
 */
const IMPORT_CONDITIONS = ["import", "node", "default", "require", "browser", "types"] as const;

function collectSubpathTargets(
  value: unknown,
  pkgDir: string,
  targets: string[],
  state: { hasExternalTarget: boolean },
): void {
  if (typeof value === "string") {
    if (value.startsWith("./")) {
      const joined = joinPath(pkgDir, value);
      if (joined !== null && !targets.includes(joined)) targets.push(joined);
    } else if (value.length > 0 && !value.startsWith("/") && !value.startsWith("../")) {
      state.hasExternalTarget = true;
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectSubpathTargets(item, pkgDir, targets, state);
    return;
  }
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    for (const condition of IMPORT_CONDITIONS) {
      if (Object.prototype.hasOwnProperty.call(record, condition)) {
        collectSubpathTargets(record[condition], pkgDir, targets, state);
      }
    }
  }
}

function parsePackageImports(path: string, text: string): SubpathImport[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [];
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return [];
  const imports = (parsed as { imports?: unknown }).imports;
  if (typeof imports !== "object" || imports === null || Array.isArray(imports)) return [];

  const pkgDir = dirname(path);
  const entries: SubpathImport[] = [];
  for (const [pattern, rawTarget] of Object.entries(imports as Record<string, unknown>)) {
    if (!pattern.startsWith("#") || pattern === "#" || pattern === "#/") continue;
    const star = pattern.indexOf("*");
    if (star !== pattern.lastIndexOf("*")) continue;
    const targets: string[] = [];
    const state = { hasExternalTarget: false };
    collectSubpathTargets(rawTarget, pkgDir, targets, state);
    entries.push({
      prefix: star === -1 ? pattern : pattern.slice(0, star),
      suffix: star === -1 ? "" : pattern.slice(star + 1),
      wildcard: star !== -1,
      targets,
      hasExternalTarget: state.hasExternalTarget,
    });
  }
  // Exact matches first, then longest prefix, then longest suffix (Node PATTERN_KEY_COMPARE).
  entries.sort(
    (a, b) =>
      Number(a.wildcard) - Number(b.wildcard) ||
      b.prefix.length - a.prefix.length ||
      b.suffix.length - a.suffix.length,
  );
  return entries;
}

/** Parse every tsconfig/jsconfig and package.json in the snapshot. Unreadable configs are ignored. */
export function parseModuleConfigs(contents: Map<string, string>): ModuleConfig[] {
  const configs: ModuleConfig[] = [];
  for (const [path, text] of contents) {
    if (isPackageConfigPath(path)) {
      configs.push({
        dir: dirname(path),
        path,
        kind: "package",
        baseUrl: null,
        aliases: [],
        subpathImports: parsePackageImports(path, text),
      });
      continue;
    }
    if (!isModuleConfigPath(path)) continue;
    const options = readOptions(path, contents, new Set());
    const aliases: PathAlias[] = [];
    if (options.paths !== null) {
      // Targets resolve against baseUrl when set, else the declaring config's directory.
      const root = options.baseUrl ?? options.paths.dir;
      for (const [pattern, targets] of Object.entries(options.paths.patterns)) {
        const star = pattern.indexOf("*");
        if (star !== pattern.lastIndexOf("*")) continue;
        const resolvedTargets = targets
          .map((target) => joinPath(root, target))
          .filter((target): target is string => target !== null);
        aliases.push({
          prefix: star === -1 ? pattern : pattern.slice(0, star),
          suffix: star === -1 ? "" : pattern.slice(star + 1),
          wildcard: star !== -1,
          targets: resolvedTargets,
        });
      }
      // Most specific pattern first, as TypeScript chooses it.
      aliases.sort((a, b) => Number(a.wildcard) - Number(b.wildcard) || b.prefix.length - a.prefix.length);
    }
    configs.push({ dir: dirname(path), path, kind: "tsconfig", baseUrl: options.baseUrl, aliases });
  }
  // Deepest directory first, so the nearest config wins.
  return configs.sort((a, b) => b.dir.length - a.dir.length);
}

const ASSET_IMPORT = /\.(css|scss|sass|less|styl|pcss|svg|png|jpe?g|gif|webp|avif|ico|bmp|woff2?|ttf|otf|eot|mp3|mp4|webm|wav|txt|md|mdx|html|wasm)$/i;

const SOURCE_SWAPS: Record<string, string[]> = {
  ".js": [".ts", ".tsx"],
  ".jsx": [".tsx"],
  ".mjs": [".mts"],
  ".cjs": [".cts"],
};

function candidates(base: string): string[] {
  const list = [base];
  const extension = /\.(js|jsx|mjs|cjs)$/.exec(base)?.[0];
  if (extension !== undefined) {
    // ESM TypeScript imports name the emitted file: "./x.js" → x.ts.
    const stem = base.slice(0, -extension.length);
    for (const swap of SOURCE_SWAPS[extension] ?? []) list.push(`${stem}${swap}`);
  }
  for (const ext of [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs"]) list.push(`${base}${ext}`);
  for (const ext of [".ts", ".tsx", ".js", ".jsx"]) list.push(`${base}/index${ext}`);
  return list;
}

function matchAlias(alias: { prefix: string; suffix: string; wildcard: boolean }, specifier: string): string | null {
  if (!alias.wildcard) return specifier === alias.prefix ? "" : null;
  if (!specifier.startsWith(alias.prefix) || !specifier.endsWith(alias.suffix)) return null;
  if (specifier.length < alias.prefix.length + alias.suffix.length) return null;
  return specifier.slice(alias.prefix.length, specifier.length - alias.suffix.length);
}

export function createResolver(knownFiles: Set<string>, configs: ModuleConfig[]): ModuleResolver {
  const tsConfigs = configs.filter((config) => config.kind !== "package");
  const pkgConfigs = configs.filter((config) => config.kind === "package");

  const nearest = (list: ModuleConfig[], from: string) =>
    list.find((config) => config.dir === "" || from === config.dir || from.startsWith(`${config.dir}/`)) ?? null;

  const firstKnown = (base: string | null) => {
    if (base === null) return null;
    for (const candidate of candidates(base)) {
      if (knownFiles.has(candidate)) return candidate;
    }
    return null;
  };

  const resolveSubpath = (from: string, specifier: string): { matched: boolean; target: string | null } => {
    const pkg = nearest(pkgConfigs, from);
    const entries = pkg?.subpathImports ?? [];
    for (const entry of entries) {
      const captured = matchAlias(entry, specifier);
      if (captured === null) continue;
      // Most specific pattern wins; do not fall through to broader patterns if this target is missing.
      if (entry.wildcard && captured.replace(/\\/g, "/").split("/").includes("..")) {
        return { matched: true, target: null };
      }
      for (const target of entry.targets) {
        const substituted = entry.wildcard ? target.replaceAll("*", captured) : target;
        const hit = firstKnown(joinPath("", substituted));
        if (hit !== null) return { matched: true, target: hit };
      }
      return { matched: true, target: null };
    }
    return { matched: false, target: null };
  };

  const resolve = (fromPath: string, specifier: string): string | null => {
    const from = normalizePath(fromPath);
    if (specifier.startsWith("./") || specifier.startsWith("../") || specifier === "." || specifier === "..") {
      return firstKnown(joinPath(dirname(from), specifier));
    }
    if (specifier.startsWith("#")) {
      const subpath = resolveSubpath(from, specifier);
      if (subpath.matched) return subpath.target;
    }
    const config = nearest(tsConfigs, from);
    if (config === null || (config.aliases.length === 0 && config.baseUrl === null)) {
      if (!specifier.startsWith("@/")) return null;
      const rest = specifier.slice(2);
      return firstKnown(joinPath("", rest)) ?? firstKnown(joinPath("src", rest));
    }
    for (const alias of config.aliases) {
      const captured = matchAlias(alias, specifier);
      if (captured === null) continue;
      for (const target of alias.targets) {
        const hit = firstKnown(joinPath("", target.replace("*", captured)));
        if (hit !== null) return hit;
      }
    }
    if (config.baseUrl !== null) return firstKnown(joinPath(config.baseUrl, specifier));
    return null;
  };

  const isLocal = (fromPath: string, specifier: string): boolean => {
    // Stylesheets, images, and fonts are bundler assets, not code relationships.
    if (ASSET_IMPORT.test(specifier.split("?")[0] ?? specifier)) return false;
    if (specifier.startsWith(".")) return true;
    const from = normalizePath(fromPath);
    if (specifier.startsWith("#")) {
      const pkg = nearest(pkgConfigs, from);
      const matched = pkg?.subpathImports?.find((entry) => matchAlias(entry, specifier) !== null);
      if (matched !== undefined) {
        return matched.targets.length > 0 || !matched.hasExternalTarget;
      }
      // `#...` is always a subpath import (never an npm package), so unmapped entries stay unknown.
      return true;
    }
    const config = nearest(tsConfigs, from);
    if (config === null || (config.aliases.length === 0 && config.baseUrl === null)) return specifier.startsWith("@/");
    // A bare specifier under baseUrl that resolves nowhere is a package.
    return config.aliases.some((alias) => matchAlias(alias, specifier) !== null);
  };

  return { resolve, isLocal };
}
