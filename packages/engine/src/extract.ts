/**
 * Static extraction without execution (docs/09).
 * JavaScript and TypeScript files are read with the TypeScript parser
 * (syntax only, no type checking), so comments, strings, and template text
 * never produce matches. Import paths are resolved later by the graph.
 * Unresolved imports and dynamic targets are recorded instead of being
 * treated as absent. Prisma and `.env` inventories use line parsers.
 */

import ts from "typescript";

export interface ImportRef {
  specifier: string;
  line: number;
  /** True for `import()` / `require()` with a non-literal target. */
  dynamic: boolean;
}

export interface NamedImport {
  specifier: string;
  /** Imported symbol names; `*` for namespace imports, empty for side-effect imports. */
  names: string[];
  line: number;
}

export type ExportKind = "value" | "type" | "reexport";

export interface ExportDef {
  name: string;
  line: number;
  isDefault: boolean;
  /**
   * `value` has runtime behavior in this file; `type` is erased at runtime
   * (interfaces, type aliases, `declare`, `export type`); `reexport`
   * forwards a binding whose body lives in another module.
   */
  kind: ExportKind;
  /** Source module and original name of a binding forwarded directly or via an import. */
  reexport?: { specifier: string; name: string };
  /**
   * Hash of the declaration printed without comments or original
   * formatting. Equal hashes on base and head mean the export did not
   * change in substance.
   */
  hash: string;
}

export interface EnvRef {
  name: string;
  line: number;
}

export interface FetchCall {
  url: string;
  method: string | null;
  line: number;
}

export interface OptionList {
  values: string[];
  line: number;
}

export interface RouteDef {
  route: string;
  methods: string[];
  /** Exported-method name → 1-based line of the handler. */
  methodLines: Record<string, number>;
  path: string;
  line: number;
}

export interface PrismaModel {
  name: string;
  fields: string[];
  path: string;
  line: number;
}

export interface PrismaEnum {
  name: string;
  values: string[];
  path: string;
  line: number;
}

export interface StarReexport {
  specifier: string;
  line: number;
}

export interface ExtractedFile {
  path: string;
  imports: ImportRef[];
  namedImports: NamedImport[];
  /** `export * from "..."` targets: names flow through this file unchanged. */
  starReexports: StarReexport[];
  exports: ExportDef[];
  envRefs: EnvRef[];
  fetches: FetchCall[];
  optionLists: OptionList[];
  /** Lines with dynamic import/require targets (unresolvable → Unknown). */
  dynamicLines: number[];
  testNames: string[];
}

export function lineOf(content: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < content.length; i += 1) {
    if (content[i] === "\n") line += 1;
  }
  return line;
}

const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const ENV_NAME = /^[A-Z][A-Z0-9_]*$/;
const TEST_CALLEES = new Set(["describe", "it", "test"]);
const FETCH_RECEIVERS = new Set(["window", "globalThis", "self"]);

/** Script kind by extension; null for files the TypeScript parser does not read. */
export function scriptKindOf(path: string): ts.ScriptKind | null {
  const lower = path.toLowerCase();
  if (lower.endsWith(".d.ts") || lower.endsWith(".ts") || lower.endsWith(".mts") || lower.endsWith(".cts")) {
    return ts.ScriptKind.TS;
  }
  if (lower.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (lower.endsWith(".jsx")) return ts.ScriptKind.JSX;
  if (lower.endsWith(".js") || lower.endsWith(".mjs") || lower.endsWith(".cjs")) return ts.ScriptKind.JS;
  return null;
}

/** Parse a source file without type checking. Syntax errors still yield a best-effort tree. */
export function parseSource(path: string, content: string, kind: ts.ScriptKind): ts.SourceFile {
  return ts.createSourceFile(path, content, ts.ScriptTarget.Latest, false, kind);
}

/** Literal text of a string or substitution-free template; null otherwise. */
function literalText(node: ts.Node | undefined): string | null {
  if (node === undefined) return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  return null;
}

/**
 * A URL from a template with substitutions: each `${…}` becomes a `${}`
 * placeholder, which `matchRoute` treats as one unknown path segment.
 */
function templateUrl(node: ts.Node): string | null {
  if (!ts.isTemplateExpression(node)) return null;
  let url = node.head.text;
  for (const span of node.templateSpans) url += "${}" + span.literal.text;
  return url;
}

function hasModifier(node: ts.Node, kind: ts.SyntaxKind): boolean {
  return ts.canHaveModifiers(node) && (ts.getModifiers(node) ?? []).some((modifier) => modifier.kind === kind);
}

function bindingNames(name: ts.BindingName, out: string[] = []): string[] {
  if (ts.isIdentifier(name)) {
    out.push(name.text);
  } else {
    for (const element of name.elements) {
      if (ts.isBindingElement(element)) bindingNames(element.name, out);
    }
  }
  return out;
}

function moduleName(name: ts.ModuleExportName): string {
  return name.text;
}

/** `process.env`, `import.meta.env`, or `Bun.env`. */
function isEnvObject(node: ts.Expression): boolean {
  if (!ts.isPropertyAccessExpression(node) || node.name.text !== "env") return false;
  const target = node.expression;
  if (ts.isIdentifier(target)) return target.text === "process" || target.text === "Bun";
  return ts.isMetaProperty(target) && target.keywordToken === ts.SyntaxKind.ImportKeyword && target.name.text === "meta";
}

/** The literal key in a call to `Deno.env.get`. */
function denoEnvKey(node: ts.CallExpression): string | null {
  const callee = node.expression;
  if (!ts.isPropertyAccessExpression(callee) || callee.name.text !== "get") return null;
  const env = callee.expression;
  if (!ts.isPropertyAccessExpression(env) || env.name.text !== "env") return null;
  if (!ts.isIdentifier(env.expression) || env.expression.text !== "Deno") return null;
  const key = node.arguments[0];
  return node.arguments.length === 1 && key !== undefined && ts.isStringLiteral(key) ? key.text : null;
}

/** `fetch(…)`, `window.fetch(…)`, `globalThis.fetch(…)`, `self.fetch(…)`. */
function isFetchCallee(node: ts.Expression): boolean {
  if (ts.isIdentifier(node)) return node.text === "fetch";
  return (
    ts.isPropertyAccessExpression(node) &&
    node.name.text === "fetch" &&
    ts.isIdentifier(node.expression) &&
    FETCH_RECEIVERS.has(node.expression.text)
  );
}

/** `describe`, `it`, `test`, and modifiers such as `it.only` or `describe.skip`. */
function isTestCallee(node: ts.Expression): boolean {
  let current = node;
  while (ts.isPropertyAccessExpression(current)) current = current.expression;
  return ts.isIdentifier(current) && TEST_CALLEES.has(current.text);
}

function isRequireCall(node: ts.CallExpression): boolean {
  return ts.isIdentifier(node.expression) && node.expression.text === "require" && node.arguments.length === 1;
}

/** `method: "POST"` in a literal options object. */
function methodOf(options: ts.Expression | undefined): string | null {
  if (options === undefined || !ts.isObjectLiteralExpression(options)) return null;
  for (const property of options.properties) {
    if (!ts.isPropertyAssignment(property)) continue;
    const key = property.name;
    const keyText = ts.isIdentifier(key) || ts.isStringLiteral(key) ? key.text : null;
    if (keyText !== "method") continue;
    const value = literalText(property.initializer)?.toUpperCase();
    return value !== undefined && HTTP_METHODS.has(value) ? value : null;
  }
  return null;
}

/**
 * FNV-1a over a canonical walk of the syntax tree. Comments and formatting
 * are trivia and never reach the walk; literal and identifier text is kept
 * exactly, so `"x  y"` and `"x y"` hash differently. Top-level local
 * declarations the node refers to (helpers, constants) are folded in, so
 * changing a helper changes the hash of every export that uses it.
 */
function declarationHash(node: ts.Node, locals: Map<string, ts.Node>): string {
  let hash = 0x811c9dc5;
  const feed = (text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
  };
  const included = new Set<ts.Node>([node]);
  const pending: ts.Node[] = [node];
  const walk = (current: ts.Node) => {
    feed(`(${current.kind}`);
    const text = leafText(current);
    if (text !== null) {
      feed(`:${text.length}:${text}`);
      if (ts.isIdentifier(current)) {
        const local = locals.get(current.text);
        if (local !== undefined && !included.has(local) && !isTypeDeclaration(local)) {
          included.add(local);
          pending.push(local);
        }
      }
    }
    ts.forEachChild(current, walk);
    feed(")");
  };
  for (let index = 0; index < pending.length; index += 1) {
    feed(index === 0 ? "" : "|");
    walk(pending[index]);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/** Source text that carries meaning for a leaf node, or null for structure. */
function leafText(node: ts.Node): string | null {
  if (ts.isIdentifier(node) || ts.isPrivateIdentifier(node)) return node.text;
  if (ts.isStringLiteral(node) || ts.isNumericLiteral(node) || ts.isBigIntLiteral(node)) return node.text;
  if (ts.isRegularExpressionLiteral(node)) return node.text;
  if (ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
    return node.rawText ?? node.text;
  }
  if (ts.isJsxText(node)) {
    // JSX drops whitespace-only lines and joins the rest with one space.
    return node.text.split(/\s*\n\s*/).filter(Boolean).join(" ");
  }
  return null;
}

function isTypeDeclaration(node: ts.Node): boolean {
  return (
    ts.isInterfaceDeclaration(node) ||
    ts.isTypeAliasDeclaration(node) ||
    hasModifier(node, ts.SyntaxKind.DeclareKeyword)
  );
}

/** Top-level declarations by local name, for `export { name }` lists. */
function localDeclarations(source: ts.SourceFile): Map<string, ts.Node> {
  const locals = new Map<string, ts.Node>();
  for (const statement of source.statements) {
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        for (const name of bindingNames(declaration.name)) locals.set(name, declaration);
      }
    } else if (
      ts.isFunctionDeclaration(statement) ||
      ts.isClassDeclaration(statement) ||
      ts.isInterfaceDeclaration(statement) ||
      ts.isTypeAliasDeclaration(statement) ||
      ts.isEnumDeclaration(statement) ||
      ts.isModuleDeclaration(statement)
    ) {
      const name = statement.name;
      if (name !== undefined && ts.isIdentifier(name)) {
        // Overloads and merged declarations: keep the implementation (last).
        locals.set(name.text, statement);
      }
    }
  }
  return locals;
}

type ImportedBindings = Map<string, NonNullable<ExportDef["reexport"]>>;

/** Imports can appear after the local export list that forwards them. */
function importedBindings(source: ts.SourceFile): ImportedBindings {
  const bindings: ImportedBindings = new Map();
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause) continue;
    const specifier = literalText(statement.moduleSpecifier);
    if (specifier === null) continue;
    const { name, namedBindings } = statement.importClause;
    if (name) bindings.set(name.text, { specifier, name: "default" });
    if (namedBindings && ts.isNamedImports(namedBindings)) {
      for (const element of namedBindings.elements) {
        bindings.set(element.name.text, { specifier, name: moduleName(element.propertyName ?? element.name) });
      }
    }
  }
  return bindings;
}

function emptyExtraction(path: string): ExtractedFile {
  return {
    path,
    imports: [],
    namedImports: [],
    starReexports: [],
    exports: [],
    envRefs: [],
    fetches: [],
    optionLists: [],
    dynamicLines: [],
    testNames: [],
  };
}

/**
 * Extract relationships from a JavaScript or TypeScript file using the
 * TypeScript parser. Only syntax is read: comments, strings, and template
 * text never produce matches, and no type information is assumed. Pass
 * `hashes: false` to leave out export hashes when nothing is compared.
 */
export function extractFile(path: string, content: string, { hashes = true }: { hashes?: boolean } = {}): ExtractedFile {
  const kind = scriptKindOf(path);
  const result = emptyExtraction(path);
  if (kind === null) return result;
  const source = parseSource(path, content, kind);
  const line = (node: ts.Node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  const { imports, namedImports, starReexports, exports, envRefs, fetches, optionLists, dynamicLines, testNames } = result;

  const locals = localDeclarations(source);
  let imported: ImportedBindings | undefined;
  const addExport = (
    name: string,
    node: ts.Node,
    options: { isDefault?: boolean; kind?: ExportKind; body?: ts.Node; reexport?: ExportDef["reexport"] } = {},
  ) => {
    const body = options.body ?? node;
    exports.push({
      name,
      line: line(node),
      isDefault: options.isDefault ?? false,
      kind: options.kind ?? (isTypeDeclaration(body) ? "type" : "value"),
      reexport: options.reexport,
      hash: hashes ? declarationHash(body, locals) : "",
    });
  };

  const visitStatement = (statement: ts.Statement) => {
    if (ts.isImportDeclaration(statement)) {
      const specifier = literalText(statement.moduleSpecifier);
      if (specifier === null) return;
      imports.push({ specifier, line: line(statement), dynamic: false });
      const clause = statement.importClause;
      if (clause === undefined) return;
      const names: string[] = [];
      if (clause.name !== undefined) names.push("default");
      const bindings = clause.namedBindings;
      if (bindings !== undefined) {
        if (ts.isNamespaceImport(bindings)) names.push("*");
        else for (const element of bindings.elements) names.push(moduleName(element.propertyName ?? element.name));
      }
      if (names.length > 0) namedImports.push({ specifier, names, line: line(statement) });
      return;
    }

    if (ts.isImportEqualsDeclaration(statement)) {
      const reference = statement.moduleReference;
      if (ts.isExternalModuleReference(reference)) {
        const specifier = literalText(reference.expression);
        if (specifier !== null) imports.push({ specifier, line: line(statement), dynamic: false });
      }
      return;
    }

    if (ts.isExportDeclaration(statement)) {
      const specifier = statement.moduleSpecifier === undefined ? null : literalText(statement.moduleSpecifier);
      if (specifier !== null) imports.push({ specifier, line: line(statement), dynamic: false });
      const clause = statement.exportClause;
      if (clause === undefined) {
        // `export * from "./x"`: every name of ./x flows through this file.
        if (specifier !== null) starReexports.push({ specifier, line: line(statement) });
        return;
      }
      if (ts.isNamespaceExport(clause)) {
        addExport(moduleName(clause.name), statement, { kind: "reexport" });
        return;
      }
      const reExported: string[] = [];
      for (const element of clause.elements) {
        const exported = moduleName(element.name);
        const local = moduleName(element.propertyName ?? element.name);
        const declaration = specifier === null ? locals.get(local) : undefined;
        let reexport: ExportDef["reexport"];
        if (specifier !== null) {
          reexport = { specifier, name: local };
        } else if (declaration === undefined && statement.moduleSpecifier === undefined) {
          imported ??= importedBindings(source);
          reexport = imported.get(local);
        }
        addExport(exported === "default" ? local : exported, element, {
          isDefault: exported === "default",
          kind: statement.isTypeOnly || element.isTypeOnly ? "type" : reexport ? "reexport" : undefined,
          body: declaration ?? element,
          reexport,
        });
        reExported.push(local);
      }
      // `export { a } from "./x"` depends on `a` existing in ./x.
      if (specifier !== null && reExported.length > 0) {
        namedImports.push({ specifier, names: reExported, line: line(statement) });
      }
      return;
    }

    if (ts.isExportAssignment(statement)) {
      // `export default <expression>` (not `export =`).
      if (!statement.isExportEquals) {
        const expression = statement.expression;
        const local = ts.isIdentifier(expression) ? locals.get(expression.text) : undefined;
        addExport(ts.isIdentifier(expression) ? expression.text : "default", statement, {
          isDefault: true,
          body: local ?? expression,
          kind: local !== undefined && isTypeDeclaration(local) ? "type" : "value",
        });
      }
      return;
    }

    if (!hasModifier(statement, ts.SyntaxKind.ExportKeyword)) return;
    const isDefault = hasModifier(statement, ts.SyntaxKind.DefaultKeyword);
    if (ts.isVariableStatement(statement)) {
      const declared = hasModifier(statement, ts.SyntaxKind.DeclareKeyword);
      for (const declaration of statement.declarationList.declarations) {
        for (const name of bindingNames(declaration.name)) {
          addExport(name, statement, { body: declaration, kind: declared ? "type" : "value" });
        }
      }
      return;
    }
    if (
      ts.isFunctionDeclaration(statement) ||
      ts.isClassDeclaration(statement) ||
      ts.isInterfaceDeclaration(statement) ||
      ts.isTypeAliasDeclaration(statement) ||
      ts.isEnumDeclaration(statement) ||
      ts.isModuleDeclaration(statement)
    ) {
      const name = statement.name;
      if (name !== undefined && ts.isIdentifier(name)) addExport(name.text, statement, { isDefault });
      else if (isDefault) addExport("default", statement, { isDefault: true });
    }
  };

  const visitCommonJsExport = (node: ts.BinaryExpression) => {
    if (node.operatorToken.kind !== ts.SyntaxKind.EqualsToken) return;
    const left = node.left;
    if (!ts.isPropertyAccessExpression(left)) return;
    const target = left.expression;
    // module.exports = { a, b: c }
    if (ts.isIdentifier(target) && target.text === "module" && left.name.text === "exports") {
      if (ts.isObjectLiteralExpression(node.right)) {
        for (const property of node.right.properties) {
          const name = property.name;
          if (name !== undefined && (ts.isIdentifier(name) || ts.isStringLiteral(name))) addExport(name.text, node);
        }
      }
      return;
    }
    // exports.a = … and module.exports.a = …
    const isExportsObject =
      (ts.isIdentifier(target) && target.text === "exports") ||
      (ts.isPropertyAccessExpression(target) &&
        ts.isIdentifier(target.expression) &&
        target.expression.text === "module" &&
        target.name.text === "exports");
    if (isExportsObject) addExport(left.name.text, node);
  };

  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const first = node.arguments[0];
      if (callee.kind === ts.SyntaxKind.ImportKeyword || isRequireCall(node)) {
        const specifier = literalText(first);
        if (specifier !== null) imports.push({ specifier, line: line(node), dynamic: false });
        else dynamicLines.push(line(node));
      } else if (isFetchCallee(callee)) {
        const url = literalText(first) ?? (first === undefined ? null : templateUrl(first));
        if (url !== null) fetches.push({ url, method: methodOf(node.arguments[1]), line: line(node) });
      } else if (isTestCallee(callee)) {
        const name = literalText(first);
        if (name !== null) testNames.push(name);
      } else {
        const name = denoEnvKey(node);
        if (name !== null && ENV_NAME.test(name)) envRefs.push({ name, line: line(node) });
      }
    } else if (ts.isPropertyAccessExpression(node)) {
      if (isEnvObject(node.expression) && ENV_NAME.test(node.name.text)) {
        envRefs.push({ name: node.name.text, line: line(node) });
      }
    } else if (ts.isElementAccessExpression(node)) {
      const name = literalText(node.argumentExpression);
      if (name !== null && isEnvObject(node.expression) && ENV_NAME.test(name)) {
        envRefs.push({ name, line: line(node) });
      }
    } else if (ts.isVariableDeclaration(node) && node.initializer !== undefined) {
      const init = node.initializer;
      // const { A, B } = process.env
      if (ts.isObjectBindingPattern(node.name) && isEnvObject(init)) {
        for (const element of node.name.elements) {
          const key = element.propertyName ?? element.name;
          const name = ts.isIdentifier(key) || ts.isStringLiteral(key) ? key.text : null;
          if (name !== null && ENV_NAME.test(name)) envRefs.push({ name, line: line(element) });
        }
      }
      // const { a, b } = require("./x")
      if (ts.isObjectBindingPattern(node.name) && ts.isCallExpression(init) && isRequireCall(init)) {
        const specifier = literalText(init.arguments[0]);
        if (specifier !== null) {
          const names: string[] = [];
          for (const element of node.name.elements) {
            const key = element.propertyName ?? element.name;
            if (ts.isIdentifier(key) || ts.isStringLiteral(key)) names.push(key.text);
          }
          if (names.length > 0) namedImports.push({ specifier, names, line: line(node) });
        }
      }
    } else if (ts.isBinaryExpression(node)) {
      visitCommonJsExport(node);
    } else if (ts.isArrayLiteralExpression(node)) {
      const elements = node.elements;
      if (elements.length >= 2 && elements.length <= 8) {
        const values = elements.map((element) => literalText(element));
        if (values.every((value): value is string => value !== null && value.length > 0)) {
          optionLists.push({ values, line: line(node) });
        }
      }
    }
    ts.forEachChild(node, visit);
  };

  for (const statement of source.statements) visitStatement(statement);
  visit(source);
  return result;
}
/** Parse `KEY=...` inventories (`.env.example`). Comments and blanks ignored. */
export function parseEnvExample(content: string): Map<string, number> {
  const names = new Map<string, number>();
  content.split("\n").forEach((raw, index) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
    if (match?.[1]) names.set(match[1], index + 1);
  });
  return names;
}

const PRISMA_MODEL = /(model|enum)\s+([A-Za-z_]\w*)\s*\{([^}]*)\}/g;

/** Parse Prisma models (field names) and enums (values) with line numbers. */
export function parsePrisma(path: string, content: string): { models: PrismaModel[]; enums: PrismaEnum[] } {
  const models: PrismaModel[] = [];
  const enums: PrismaEnum[] = [];
  for (const match of content.matchAll(PRISMA_MODEL)) {
    const kind = match[1];
    const name = match[2];
    const body = match[3];
    if (kind === undefined || name === undefined || body === undefined || match.index === undefined) continue;
    const line = lineOf(content, match.index);
    const tokens = body
      .split("\n")
      .map((raw) => raw.trim())
      .filter((raw) => raw && !raw.startsWith("//") && !raw.startsWith("@@") && !raw.startsWith("@"))
      .map((raw) => raw.split(/\s+/)[0])
      .filter((token): token is string => token !== undefined && /^[A-Za-z_]\w*$/.test(token));
    if (kind === "model") models.push({ name, fields: tokens, path, line });
    else enums.push({ name, values: tokens, path, line });
  }
  return { models, enums };
}

export const DEFAULT_NEXT_PAGE_EXTENSIONS = ["tsx", "ts", "jsx", "js"] as const;
export const LEGACY_NEXT_PAGE_EXTENSIONS = [
  "tsx",
  "ts",
  "jsx",
  "js",
  "mts",
  "cts",
  "mjs",
  "cjs",
] as const;

export type NextPageExtensionsResult =
  | { status: "default" }
  | { status: "configured"; extensions: string[]; path: string }
  | { status: "unreadable"; path: string; reason: string };

const NEXT_CONFIG_FILE = /(^|\/)next\.config\.(?:js|ts|mjs|cjs|mts|cts)$/i;

export function isNextConfigPath(path: string): boolean {
  return NEXT_CONFIG_FILE.test(path.replace(/\\/g, "/"));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizePageExtensions(pageExtensions?: readonly string[]): string[] {
  const source = pageExtensions ?? DEFAULT_NEXT_PAGE_EXTENSIONS;
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const raw of source) {
    const clean = raw.trim().replace(/^\.+/, "");
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    normalized.push(clean);
  }
  return normalized.sort((a, b) => b.length - a.length);
}

function routeFileMatchers(pageExtensions?: readonly string[]): {
  appFile: RegExp;
  appRouteFile: RegExp;
  pagesApiFile: RegExp;
} | null {
  const normalized = normalizePageExtensions(pageExtensions);
  if (normalized.length === 0) return null;
  const extGroup = normalized.map(escapeRegExp).join("|");
  return {
    appFile: new RegExp(`(^|/)app/(?:(.+?)/)?(page|route|layout|loading|error)\\.(?:${extGroup})$`),
    appRouteFile: new RegExp(`(^|/)route\\.(?:${extGroup})$`),
    pagesApiFile: new RegExp(`(^|/)pages/api/(.+?)\\.(?:${extGroup})$`),
  };
}

function unwrapExpr(expr: ts.Expression): ts.Expression {
  let current = expr;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isNonNullExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function staticPropertyName(name: ts.PropertyName): string | null {
  const literal = literalText(name);
  if (literal !== null) return literal;
  if (ts.isIdentifier(name) || ts.isNumericLiteral(name)) return name.text;
  return null;
}

function resolveIdentifierExpr(
  expr: ts.Expression,
  bindings: Map<string, ts.Expression>,
  seen: Set<string>,
): ts.Expression | null {
  const unwrapped = unwrapExpr(expr);
  if (!ts.isIdentifier(unwrapped)) return unwrapped;
  if (seen.has(unwrapped.text)) return null;
  const bound = bindings.get(unwrapped.text);
  if (!bound) return null;
  seen.add(unwrapped.text);
  return resolveIdentifierExpr(bound, bindings, seen);
}

function extractStringArrayLiteral(
  expr: ts.Expression,
  bindings: Map<string, ts.Expression>,
): string[] | null {
  const resolved = resolveIdentifierExpr(expr, bindings, new Set());
  if (!resolved || !ts.isArrayLiteralExpression(resolved)) return null;
  const values: string[] = [];
  for (const el of resolved.elements) {
    const text = literalText(unwrapExpr(el));
    if (text === null) return null;
    const clean = text.trim().replace(/^\.+/, "");
    if (!clean) return null;
    values.push(clean);
  }
  return values.length > 0 ? values : null;
}

function extractPageExtensionsFromObject(
  obj: ts.ObjectLiteralExpression,
  bindings: Map<string, ts.Expression>,
  path: string,
  seenObjects: Set<ts.ObjectLiteralExpression>,
): NextPageExtensionsResult {
  if (seenObjects.has(obj)) {
    return { status: "unreadable", path, reason: `Cyclic reference in ${path} cannot be read statically.` };
  }
  seenObjects.add(obj);

  let found: string[] | null = null;
  let unresolvedAfterFound = false;

  for (const prop of obj.properties) {
    if (ts.isSpreadAssignment(prop)) {
      const target = resolveIdentifierExpr(prop.expression, bindings, new Set());
      if (target && ts.isObjectLiteralExpression(target)) {
        const inner = extractPageExtensionsFromObject(target, bindings, path, seenObjects);
        if (inner.status === "unreadable") {
          unresolvedAfterFound = true;
          found = null;
        } else if (inner.status === "configured") {
          found = inner.extensions;
          unresolvedAfterFound = false;
        }
      } else {
        unresolvedAfterFound = true;
        found = null;
      }
      continue;
    }

    if (ts.isShorthandPropertyAssignment(prop)) {
      if (prop.name.text === "pageExtensions") {
        const bound = bindings.get("pageExtensions");
        const arr = bound ? extractStringArrayLiteral(bound, bindings) : null;
        if (!arr) {
          return {
            status: "unreadable",
            path,
            reason: `pageExtensions in ${path} could not be read as a static array of string literals.`,
          };
        }
        found = arr;
        unresolvedAfterFound = false;
      }
      continue;
    }

    if (ts.isPropertyAssignment(prop)) {
      const name = staticPropertyName(prop.name);
      if (name === null) {
        return {
          status: "unreadable",
          path,
          reason: `Computed property in ${path} prevents reading pageExtensions statically.`,
        };
      }
      if (name === "pageExtensions") {
        const arr = extractStringArrayLiteral(prop.initializer, bindings);
        if (!arr) {
          return {
            status: "unreadable",
            path,
            reason: `pageExtensions in ${path} could not be read as a static array of string literals.`,
          };
        }
        found = arr;
        unresolvedAfterFound = false;
      }
      continue;
    }

    if (ts.isMethodDeclaration(prop) || ts.isGetAccessorDeclaration(prop) || ts.isSetAccessorDeclaration(prop)) {
      const name = staticPropertyName(prop.name);
      if (name === null || name === "pageExtensions") {
        return {
          status: "unreadable",
          path,
          reason: `Dynamic pageExtensions accessor in ${path} cannot be read statically.`,
        };
      }
    }
  }

  if (unresolvedAfterFound) {
    return {
      status: "unreadable",
      path,
      reason: `Spread in ${path} prevents reading pageExtensions statically.`,
    };
  }
  if (found !== null) {
    return { status: "configured", extensions: normalizePageExtensions(found), path };
  }
  return { status: "default" };
}

/**
 * Statically inspect a Next.js config file (`next.config.{js,ts,mjs,cjs,mts,cts}`)
 * for a plain literal `pageExtensions` array without executing repository code.
 */
export function extractNextPageExtensions(path: string, content: string): NextPageExtensionsResult {
  const kind = scriptKindOf(path) ?? ts.ScriptKind.TS;
  const sourceFile = parseSource(path, content, kind);

  // A config that can't name `pageExtensions` uses the Next.js defaults,
  // however it is exported or wrapped (withSentryConfig, a phase function...).
  const mention = pageExtensionsMention(sourceFile);
  if (mention === "none") return { status: "default" };

  const reassigned = new Set<string>();
  const collectReassignments = (node: ts.Node) => {
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(node.left)) {
      reassigned.add(node.left.text);
    } else if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) && ts.isIdentifier(node.operand)) {
      reassigned.add(node.operand.text);
    }
    ts.forEachChild(node, collectReassignments);
  };
  ts.forEachChild(sourceFile, collectReassignments);

  const bindings = new Map<string, ts.Expression>();
  const exportExprs: ts.Expression[] = [];
  let hasDynamicDefaultFunction = false;

  for (const stmt of sourceFile.statements) {
    if (ts.isVariableStatement(stmt)) {
      const isConst = (stmt.declarationList.flags & ts.NodeFlags.Const) !== 0;
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && decl.initializer && (isConst || !reassigned.has(decl.name.text))) {
          bindings.set(decl.name.text, decl.initializer);
        }
      }
    } else if (ts.isExportAssignment(stmt)) {
      exportExprs.push(stmt.expression);
    } else if (ts.isFunctionDeclaration(stmt) && hasModifier(stmt, ts.SyntaxKind.DefaultKeyword)) {
      hasDynamicDefaultFunction = true;
    } else if (ts.isExpressionStatement(stmt) && ts.isBinaryExpression(stmt.expression)) {
      const bin = stmt.expression;
      if (bin.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(bin.left) && ts.isIdentifier(bin.left.expression)) {
        const owner = bin.left.expression.text;
        const prop = bin.left.name.text;
        if ((owner === "module" && prop === "exports") || (owner === "exports" && prop === "default")) {
          exportExprs.push(bin.right);
        }
      }
    }
  }

  if (hasDynamicDefaultFunction || exportExprs.length !== 1) {
    return {
      status: "unreadable",
      path,
      reason: `Next config at ${path} uses a dynamic or non-standard export; pageExtensions cannot be read statically.`,
    };
  }

  // Plugin wrappers such as `withMDX(nextConfig)` take the config as their
  // first argument; read through them to the object literal.
  let target = resolveIdentifierExpr(exportExprs[0]!, bindings, new Set());
  for (let depth = 0; target && ts.isCallExpression(target) && target.arguments.length > 0 && depth < 8; depth++) {
    target = resolveIdentifierExpr(target.arguments[0]!, bindings, new Set());
  }
  const unreadable: NextPageExtensionsResult = {
    status: "unreadable",
    path,
    reason: `Next config at ${path} sets pageExtensions in a way that cannot be read statically.`,
  };
  if (!target || !ts.isObjectLiteralExpression(target)) return unreadable;

  const result = extractPageExtensionsFromObject(target, bindings, path, new Set());
  // The file names pageExtensions, but not in the config object: it is set
  // somewhere we can't follow (a wrapper's options, a later mutation).
  return result.status === "default" && mention === "named" ? unreadable : result;
}

/**
 * `named`: the file spells `pageExtensions` (identifier or string).
 * `maybe`: it could set it without spelling it (a computed key, a spread,
 * a `config[key]` access), so the config must be read to rule it out.
 * `none`: it cannot set it, so the Next.js defaults apply.
 */
function pageExtensionsMention(sourceFile: ts.SourceFile): "named" | "maybe" | "none" {
  let mention: "named" | "maybe" | "none" = "none";
  const isLiteralKey = (expr: ts.Expression) => ts.isStringLiteralLike(expr) || ts.isNumericLiteral(expr);
  const visit = (node: ts.Node) => {
    if (mention === "named") return;
    if ((ts.isIdentifier(node) || ts.isStringLiteralLike(node)) && node.text === "pageExtensions") {
      mention = "named";
      return;
    }
    if (
      ts.isSpreadAssignment(node) ||
      (ts.isComputedPropertyName(node) && !isLiteralKey(node.expression)) ||
      (ts.isElementAccessExpression(node) && !isLiteralKey(node.argumentExpression))
    ) {
      mention = "maybe";
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return mention;
}

export interface NextConfigMap {
  configsByDir: Map<string, NextPageExtensionsResult>;
  unreadable: { path: string; reason: string }[];
}

export function collectNextConfigs(contents: Map<string, string>): NextConfigMap {
  const configsByDir = new Map<string, NextPageExtensionsResult>();
  const unreadable: { path: string; reason: string }[] = [];
  const configPaths = [...contents.keys()].filter(isNextConfigPath).sort();
  for (const path of configPaths) {
    const normalized = path.replace(/\\/g, "/");
    const lastSlash = normalized.lastIndexOf("/");
    const dir = lastSlash === -1 ? "" : normalized.slice(0, lastSlash);
    const result = extractNextPageExtensions(normalized, contents.get(path) ?? "");
    if (!configsByDir.has(dir)) {
      configsByDir.set(dir, result);
    }
    if (result.status === "unreadable") {
      unreadable.push({ path: result.path, reason: result.reason });
    }
  }
  return { configsByDir, unreadable };
}

export function resolvePageExtensionsForPath(path: string, configMap: NextConfigMap): readonly string[] | undefined {
  if (configMap.configsByDir.size === 0) return undefined;
  const normalized = path.replace(/\\/g, "/");
  let dir = normalized.includes("/") ? normalized.slice(0, normalized.lastIndexOf("/")) : "";
  while (true) {
    const hit = configMap.configsByDir.get(dir);
    if (hit) {
      if (hit.status === "configured") return hit.extensions;
      if (hit.status === "unreadable") return LEGACY_NEXT_PAGE_EXTENSIONS;
      return undefined;
    }
    if (dir === "") break;
    const slash = dir.lastIndexOf("/");
    dir = slash === -1 ? "" : dir.slice(0, slash);
  }
  return undefined;
}

function mapRouteSegment(segment: string): string {
  const optionalCatchAll = /^\[\[\.\.\.([^\]]+)\]\]$/.exec(segment);
  if (optionalCatchAll?.[1]) return `:${optionalCatchAll[1]}*`;
  const catchAll = /^\[\.\.\.([^\]]+)\]$/.exec(segment);
  if (catchAll?.[1]) return `:${catchAll[1]}+`;
  const dynamic = /^\[([^\]]+)\]$/.exec(segment);
  return dynamic?.[1] ? `:${dynamic[1]}` : segment;
}

/** Map Next.js App Router and Pages Router API files to route patterns (`[id]` -> `:id`, `[...s]` -> `:s+`, `[[...s]]` -> `:s*`). */
export function toRoutePattern(path: string, pageExtensions?: readonly string[]): string | null {
  const normalized = path.replace(/\\/g, "/");
  const matchers = routeFileMatchers(pageExtensions);
  if (!matchers) return null;
  const match = matchers.appFile.exec(normalized);
  if (match) {
    const middle = match[2] ?? "";
    const segments = middle
      .split("/")
      .filter(Boolean)
      .filter((segment) => !(segment.startsWith("(") && segment.endsWith(")")))
      .map(mapRouteSegment);
    return `/${segments.join("/")}`;
  }
  const pagesMatch = matchers.pagesApiFile.exec(normalized);
  if (pagesMatch) {
    const segments = (pagesMatch[2] ?? "").split("/").filter(Boolean).map(mapRouteSegment);
    if (segments[segments.length - 1] === "index") {
      segments.pop();
    }
    return segments.length === 0 ? "/api" : `/api/${segments.join("/")}`;
  }
  return null;
}

function handlerName(statement: ts.Statement): { name: string; node: ts.Node }[] {
  if (!hasModifier(statement, ts.SyntaxKind.ExportKeyword)) return [];
  if (ts.isFunctionDeclaration(statement) && statement.name !== undefined) {
    return [{ name: statement.name.text, node: statement }];
  }
  // export const GET = handler;
  if (ts.isVariableStatement(statement)) {
    return statement.declarationList.declarations.flatMap((declaration) =>
      ts.isIdentifier(declaration.name) ? [{ name: declaration.name.text, node: statement }] : [],
    );
  }
  return [];
}

/** Extract route definitions (pattern + exported HTTP methods) from route files. */
export function extractRoute(path: string, content: string, pageExtensions?: readonly string[]): RouteDef | null {
  const pattern = toRoutePattern(path, pageExtensions);
  if (pattern === null) return null;
  const normalized = path.replace(/\\/g, "/");
  const matchers = routeFileMatchers(pageExtensions);
  if (!matchers) return null;
  const isPagesApi = matchers.pagesApiFile.test(normalized);
  const isRouteFile = matchers.appRouteFile.test(normalized);
  if (!isRouteFile && !isPagesApi) return null;
  const kind = scriptKindOf(path);
  const methods: string[] = [];
  const methodLines: Record<string, number> = {};
  if (kind === null) return { route: pattern, methods, methodLines, path, line: 1 };
  const source = parseSource(path, content, kind);
  const record = (name: string, node: ts.Node) => {
    if (!HTTP_METHODS.has(name) || methodLines[name] !== undefined) return;
    methods.push(name);
    methodLines[name] = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  };
  for (const statement of source.statements) {
    for (const handler of handlerName(statement)) record(handler.name, handler.node);
    // export { handler as GET, handler as POST }
    if (ts.isExportDeclaration(statement) && statement.exportClause && ts.isNamedExports(statement.exportClause)) {
      for (const element of statement.exportClause.elements) record(element.name.text, element);
    }
  }
  return { route: pattern, methods, methodLines, path, line: 1 };
}

/**
 * Match a fetched URL against a route pattern. Query strings and hashes are
 * ignored; `:param` segments match any single path segment, `:param+` matches
 * one or more trailing segments, `:param*` matches zero or more trailing
 * segments, and a URL segment built from a template substitution (`${}`)
 * matches any pattern segment because its runtime value is unknown.
 */
export function matchRoute(pattern: string, url: string): boolean {
  const clean = url.split("?")[0]?.split("#")[0] ?? url;
  const patternSegments = pattern.split("/").filter(Boolean);
  const urlSegments = clean.split("/").filter(Boolean);
  const last = patternSegments[patternSegments.length - 1];
  const isOptionalCatchAll = last !== undefined && last.startsWith(":") && last.endsWith("*");
  const isCatchAll = last !== undefined && last.startsWith(":") && last.endsWith("+");

  if (isOptionalCatchAll || isCatchAll) {
    const prefix = patternSegments.slice(0, -1);
    const minLength = isCatchAll ? prefix.length + 1 : prefix.length;
    if (urlSegments.length < minLength) return false;
    return prefix.every(
      (segment, index) =>
        segment.startsWith(":") || segment === urlSegments[index] || (urlSegments[index] ?? "").includes("${}"),
    );
  }

  if (patternSegments.length !== urlSegments.length) return false;
  return patternSegments.every(
    (segment, index) =>
      segment.startsWith(":") || segment === urlSegments[index] || (urlSegments[index] ?? "").includes("${}"),
  );
}

/** Next.js tries a fixed segment before a parameter, and a catch-all last. */
function specificity(pattern: string): string {
  return pattern
    .split("/")
    .filter(Boolean)
    .map((segment) => (!segment.startsWith(":") ? "0" : /[*+]$/.test(segment) ? "2" : "1"))
    .join("");
}

/**
 * The routes that can answer a fetched URL. A literal URL has one answer, the
 * most specific match. A URL with a substitution could reach any match.
 */
export function servingRoutes<T extends { route: string }>(routes: readonly T[], url: string): T[] {
  const matches = routes.filter((route) => matchRoute(route.route, url));
  if (matches.length < 2 || (url.split("?")[0] ?? url).includes("${}")) return matches;
  const best = matches.map((route) => specificity(route.route)).sort()[0];
  return matches.filter((route) => specificity(route.route) === best);
}
