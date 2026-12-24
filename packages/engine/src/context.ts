/**
 * What a file connects to, before it changes: exports, the files that import
 * them (through re-exports too), tests, route callers, and environment names.
 * It reads one snapshot and uses the same extraction and resolution as
 * `analyze`. Uses it cannot trace are returned as unknown, so that an empty
 * list is never presented as proof that nothing depends on the file.
 */

import { ENV_INVENTORY_NAMES, isTestPath, normalizePath } from "./eligibility";
import {
  collectNextConfigs,
  type ExportDef,
  extractFile,
  extractRoute,
  type ExtractedFile,
  matchRoute,
  parseEnvExample,
  resolvePageExtensionsForPath,
  scriptKindOf,
} from "./extract";
import { isProximate } from "./proximity";
import { createResolver, isPackageConfigPath, joinPath, parseModuleConfigs } from "./resolve";
import { importName, isAuthBoundary, isFrameworkEntry } from "./rules";
import type { RepoFile, UnknownItem } from "./types";

export interface ContextExport {
  /** Name importers use; a default export is "default". */
  name: string;
  line: number;
  kind: ExportDef["kind"];
}

export interface ContextImporter {
  path: string;
  line: number;
  /** Names used from the file; "*" when the whole module is imported. */
  names: string[];
  /** The re-exporting file it goes through, when it does not import the file directly. */
  via?: string;
  /** True when it passes the names on to its own importers. */
  reexports: boolean;
}

export interface ContextTest {
  path: string;
  /** "import" is evidence that the test uses the file; "name" is only a similar filename. */
  match: "import" | "name";
}

export interface ContextRoute {
  route: string;
  methods: string[];
  calledBy: { path: string; line: number; method: string | null; url: string }[];
}

export interface ContextEnv {
  name: string;
  line: number;
  /** Null when the repository has no readable inventory. */
  inInventory: boolean | null;
}

export interface FileContext {
  path: string;
  exports: ContextExport[];
  /** `export *` sources: their names are available from this file as well. */
  exportsAllFrom: string[];
  importedBy: ContextImporter[];
  tests: ContextTest[];
  route: ContextRoute | null;
  env: ContextEnv[];
  envInventory: string | null;
  boundary: "auth" | null;
  /** True when a framework or tool loads the file, so importers do not show every use. */
  frameworkEntry: boolean;
  unknown: UnknownItem[];
}

export interface ContextInput {
  /** Every readable file in the snapshot. */
  files: RepoFile[];
  exampleEnvPath?: string;
}

/** Whether `fileContext` can describe this kind of file. */
export function supportsContext(path: string): boolean {
  return scriptKindOf(path) !== null;
}

function parameters(route: string): number {
  return route.split("/").filter((segment) => segment.startsWith(":")).length;
}

function byPath(a: { path: string; line?: number }, b: { path: string; line?: number }): number {
  return a.path < b.path ? -1 : a.path > b.path ? 1 : (a.line ?? 0) - (b.line ?? 0);
}

interface NamedPackage {
  name: string;
  dir: string;
  /** The file a specifier names in `exports`, when it is written as a plain path. */
  entry(specifier: string): string | null;
}

/** A workspace package other files may import by name. */
function namedPackage(path: string, content: string): NamedPackage[] {
  let config: { name?: unknown; exports?: unknown } | null;
  try {
    config = JSON.parse(content) as typeof config;
  } catch {
    return [];
  }
  const name = config?.name;
  if (typeof name !== "string" || name === "") return [];
  const dir = path.split("/").slice(0, -1).join("/");
  const exported = config?.exports;
  const targets = new Map<string, unknown>(
    typeof exported === "string" ? [[".", exported]] : typeof exported === "object" && exported !== null ? Object.entries(exported) : [],
  );
  const entry = (specifier: string) => {
    if (specifier !== name && !specifier.startsWith(`${name}/`)) return null;
    const target = targets.get(`.${specifier.slice(name.length)}`);
    return typeof target === "string" ? joinPath(dir, target) : null;
  };
  return [{ name, dir, entry }];
}

/** Describe each requested path. Paths missing from the snapshot are left out. */
export function fileContext(input: ContextInput, paths: string[]): FileContext[] {
  const contents = new Map(input.files.map((file) => [normalizePath(file.path), file.content]));
  const files = new Map<string, ExtractedFile>();
  for (const [path, content] of contents) files.set(path, extractFile(path, content, { hashes: false }));

  const resolver = createResolver(new Set(files.keys()), parseModuleConfigs(contents));
  const packages = [...contents].flatMap(([path, content]) => (isPackageConfigPath(path) ? namedPackage(path, content) : []));
  const resolved = new Map<string, string | null>();
  const resolve = (from: string, specifier: string): string | null => {
    const key = `${from}\0${specifier}`;
    let target = resolved.get(key);
    if (target === undefined) {
      target = resolver.resolve(from, specifier) ?? packages.map((item) => item.entry(specifier)).find((path) => path !== null && files.has(path)) ?? null;
      resolved.set(key, target);
    }
    return target;
  };

  const inventoryPath =
    input.exampleEnvPath !== undefined
      ? normalizePath(input.exampleEnvPath)
      : ENV_INVENTORY_NAMES.find((path) => contents.has(path));
  const inventory = inventoryPath === undefined ? undefined : contents.get(inventoryPath);
  const inventoryNames = inventory === undefined ? null : parseEnvExample(inventory);

  const nextConfigs = collectNextConfigs(contents);
  const routes = [...contents]
    .map(([path, content]) => extractRoute(path, content, resolvePageExtensionsForPath(path, nextConfigs)))
    .filter((route) => route !== null);

  const importersOf = (target: string): ContextImporter[] => {
    /** The target and every file that re-exports some of it. */
    const forwarding = new Set([target]);

    /** Whether `name` can be imported from the target. */
    const provides = (path: string, name: string, seen = new Set<string>()): boolean => {
      if (seen.has(path)) return false;
      seen.add(path);
      const file = files.get(path);
      if (file === undefined) return false;
      if (file.exports.some((exp) => importName(exp) === name)) return true;
      return name !== "default" && file.starReexports.some((star) => {
        const next = resolve(path, star.specifier);
        return next !== null && provides(next, name, seen);
      });
    };

    /** The name in the target that `name` of `path` forwards, or null. */
    const trace = (path: string, name: string, seen: Set<string>): string | null => {
      if (path === target) return provides(path, name) ? name : null;
      const key = `${path}\0${name}`;
      if (seen.has(key)) return null;
      seen.add(key);
      const file = files.get(path);
      if (file === undefined) return null;
      // An explicit export hides anything a star re-export would provide.
      const explicit = file.exports.filter((exp) => importName(exp) === name);
      if (explicit.length > 0) {
        for (const exp of explicit) {
          if (exp.reexport !== undefined) {
            const next = resolve(path, exp.reexport.specifier);
            const found = next === null ? null : trace(next, exp.reexport.name, seen);
            if (found !== null) return found;
          } else if (exp.kind === "reexport") {
            // `export * as ns from "./x"` forwards the whole module.
            const source = file.imports.find((item) => item.line === exp.line);
            const next = source === undefined ? null : resolve(path, source.specifier);
            if (next !== null && forwarding.has(next)) return "*";
          }
        }
        return null;
      }
      if (name === "default") return null;
      for (const star of file.starReexports) {
        const next = resolve(path, star.specifier);
        const found = next === null ? null : trace(next, name, seen);
        if (found !== null) return found;
      }
      return null;
    };

    // Grown until nothing is added, so files that re-export each other in a
    // circle are all found.
    let size = 0;
    while (size !== forwarding.size) {
      size = forwarding.size;
      for (const [path, file] of files) {
        if (forwarding.has(path)) continue;
        const forwards =
          file.starReexports.some((star) => forwarding.has(resolve(path, star.specifier) ?? "")) ||
          file.exports.some(
            (exp) => (exp.kind === "reexport" || exp.reexport !== undefined) && trace(path, importName(exp), new Set()) !== null,
          );
        if (forwards) forwarding.add(path);
      }
    }

    const importers = new Map<string, ContextImporter>();
    for (const [path, file] of files) {
      if (path === target) continue;
      const add = (line: number, names: string[], via?: string) => {
        const key = `${path}\0${via ?? ""}`;
        const existing = importers.get(key);
        if (existing === undefined) {
          const reexports =
            file.starReexports.some((item) => item.line === line) ||
            file.exports.some((exp) => {
              if (exp.reexport !== undefined) return resolve(path, exp.reexport.specifier) === (via ?? target);
              return exp.kind === "reexport" && exp.line === line;
            });
          importers.set(key, { path, line, names: [...new Set(names)], ...(via === undefined ? {} : { via }), reexports });
          return;
        }
        existing.line = Math.min(existing.line, line);
        existing.names = [...new Set([...existing.names, ...names])];
      };
      for (const item of file.imports) {
        const from = resolve(path, item.specifier);
        if (from === null) continue;
        const named = file.namedImports.filter((entry) => entry.line === item.line && entry.specifier === item.specifier);
        const names = named.flatMap((entry) => entry.names);
        const whole = names.length === 0 || names.includes("*");
        if (from === target) {
          add(item.line, whole ? ["*"] : names);
          continue;
        }
        const traced = names.map((name) => (name === "*" ? null : trace(from, name, new Set()))).filter((name) => name !== null);
        if (whole && forwarding.has(from)) traced.push("*");
        if (traced.length > 0) add(item.line, traced, from);
      }
    }
    return [...importers.values()].sort(byPath);
  };

  const unknownFor = (target: string, file: ExtractedFile): UnknownItem[] => {
    const unknown: UnknownItem[] = [];
    for (const item of file.imports) {
      if (resolve(target, item.specifier) !== null || !resolver.isLocal(target, item.specifier)) continue;
      unknown.push({ category: "unresolved", detail: `Import "${item.specifier}" on line ${item.line} resolves to no known file.`, paths: [target] });
    }
    if (file.dynamicLines.length > 0) {
      unknown.push({ category: "dynamic", detail: `Loads a module by a computed path on line ${file.dynamicLines.join(", ")}.`, paths: [target] });
    }

    // Uses elsewhere that could be of this file.
    const stem = (path: string) => (path.split("/").pop() ?? path).replace(/\.\w+$/, "");
    const segments = target.split("/");
    const name = stem(target) === "index" ? (segments.at(-2) ?? "index") : stem(target);
    const unresolved = [...files].filter(([path, other]) =>
      path !== target &&
      other.imports.some((item) => resolve(path, item.specifier) === null && resolver.isLocal(path, item.specifier) && stem(item.specifier) === name),
    );
    if (unresolved.length > 0) {
      unknown.push({ category: "unresolved", detail: "Has an import with a matching name that resolves to no known file, so it may use this one.", paths: unresolved.map(([path]) => path).sort() });
    }
    const owner = packages
      .filter((item) => item.dir === "" || target.startsWith(`${item.dir}/`))
      .sort((a, b) => b.dir.length - a.dir.length)[0];
    if (owner !== undefined) {
      const users = [...files].filter(([path, other]) =>
        path !== target &&
        other.imports.some((item) =>
          (item.specifier === owner.name || item.specifier.startsWith(`${owner.name}/`)) && resolve(path, item.specifier) === null),
      );
      if (users.length > 0) {
        unknown.push({ category: "unresolved", detail: `Imports the package ${owner.name} by name, which is not traced to a file, so it may use this one.`, paths: users.map(([path]) => path).sort() });
      }
    }
    const dynamic = [...files].filter(([path, other]) => path !== target && other.dynamicLines.length > 0);
    if (dynamic.length > 0) {
      unknown.push({ category: "dynamic", detail: "Loads a module by a computed path, so it may use this one.", paths: dynamic.map(([path]) => path).sort() });
    }
    return unknown;
  };

  const routeFor = (target: string): ContextRoute | null => {
    const own = routes.find((route) => route.path === target);
    if (own === undefined) return null;
    const calledBy = [...files].flatMap(([path, file]) =>
      file.fetches.flatMap((call) => {
        if (!matchRoute(own.route, call.url)) return [];
        // A literal URL goes to the most specific route that matches it.
        const moreSpecific =
          !call.url.includes("${}") &&
          routes.some((route) => parameters(route.route) < parameters(own.route) && matchRoute(route.route, call.url));
        return moreSpecific ? [] : [{ path, line: call.line, method: call.method, url: call.url }];
      }),
    );
    return { route: own.route, methods: own.methods, calledBy: calledBy.sort(byPath) };
  };

  return [...new Set(paths.map(normalizePath))].flatMap((target) => {
    const file = files.get(target);
    if (file === undefined || !supportsContext(target)) return [];
    const importers = importersOf(target);
    const imported = [...new Set(importers.filter((item) => isTestPath(item.path)).map((item) => item.path))];
    const similar = imported.length > 0 || isTestPath(target) ? [] : [...files.keys()].filter((path) => isTestPath(path) && isProximate(target, path)).sort();
    const exports = new Map(file.exports.map((exp) => [importName(exp), { name: importName(exp), line: exp.line, kind: exp.kind }]));
    const env = new Map(file.envRefs.map((ref) => [ref.name, ref.line]).reverse() as [string, number][]);
    const route = routeFor(target);
    return [{
      path: target,
      exports: [...exports.values()].sort((a, b) => a.line - b.line),
      exportsAllFrom: file.starReexports.map((star) => star.specifier),
      importedBy: importers.filter((item) => !isTestPath(item.path)),
      tests: [
        ...imported.map((path) => ({ path, match: "import" as const })),
        ...similar.map((path) => ({ path, match: "name" as const })),
      ],
      route,
      env: [...env].map(([name, line]) => ({ name, line, inInventory: inventoryNames === null ? null : inventoryNames.has(name) })).sort((a, b) => a.line - b.line),
      envInventory: inventoryNames === null ? null : (inventoryPath ?? null),
      boundary: isAuthBoundary(target) ? "auth" as const : null,
      frameworkEntry: route !== null || isFrameworkEntry(target),
      unknown: unknownFor(target, file),
    }];
  });
}
