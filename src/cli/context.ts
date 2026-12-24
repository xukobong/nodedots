import { realpath } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileContext, supportsContext, type FileContext } from "@nodedots/engine/context";
import { snapshot } from "./git";
import { CliError, MAX_CONTEXT_FILES, type ContextOptions } from "./options";
import { oneLine } from "./render-agent";

/** Repository paths a FILE argument may mean, most likely first. */
async function candidates(root: string, cwd: string, file: string): Promise<string[]> {
    const from = async (base: string) => {
        const absolute = resolve(base, file);
        // Resolve linked folders, such as /tmp on macOS, but not the file itself.
        const real = join(await realpath(dirname(absolute)).catch(() => dirname(absolute)), basename(absolute));
        const path = relative(root, real);
        return path === "" || path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path) ? null : path.split(sep).join("/");
    };
    // A path copied from NodeDots output starts at the repository root.
    const found = [await from(cwd), ...(isAbsolute(file) ? [] : [await from(root)])];
    return [...new Set(found.filter(path => path !== null))];
}

export async function context(options: ContextOptions, cliVersion: string): Promise<string> {
    // The working tree, new files included: what an editor is about to change.
    const { root, input } = await snapshot({ cwd: options.cwd, base: "HEAD", staged: false, includeUntracked: true, format: "text", failOn: "none", requireFull: false, envExample: options.envExample });
    const files = [...input.files, ...input.changes.flatMap(change => change.head === null ? [] : [{ path: change.path, content: change.head }])];
    const known = new Set(files.map(file => file.path)), { skipped, truncation } = input.retrievalNotes!;
    const paths: string[] = [];
    for (const file of options.files) {
        const choices = await candidates(root, options.cwd, file);
        if (choices.length === 0)
            throw new CliError(`${file} is outside this repository.`);
        const path = choices.find(item => known.has(item));
        if (path === undefined) {
            const reason = skipped.find(item => choices.includes(item.path))?.reason;
            if (choices.every(item => !supportsContext(item)))
                throw new CliError(`${file} is not supported. context reads JavaScript and TypeScript files.`);
            throw new CliError(reason ? `${file} was not read: ${reason}.` : `${file} was not found, or Git ignores it.`);
        }
        if (!supportsContext(path))
            throw new CliError(`${file} is not supported. context reads JavaScript and TypeScript files.`);
        paths.push(path);
    }
    if (options.changed) {
        const changed = input.changes.filter(change => change.head !== null && supportsContext(change.path)).map(change => change.path).sort();
        if (changed.length > MAX_CONTEXT_FILES)
            truncation.push(`Showing ${MAX_CONTEXT_FILES} of ${changed.length} changed files; name the others to see them.`);
        paths.push(...changed.slice(0, MAX_CONTEXT_FILES));
        if (paths.length === 0 && options.format === "text")
            return "No changed JavaScript or TypeScript files.\n";
    }
    const result = fileContext({ files, exampleEnvPath: options.envExample }, paths);
    // Only files that could hold an import matter here, not images or docs.
    const unread = skipped.filter(item => supportsContext(item.path));
    const partial = truncation.length > 0 || unread.length > 0;
    if (options.format === "json")
        return JSON.stringify({ schemaVersion: 1, cliVersion, files: result, unread, truncated: truncation.length > 0 }, null, 2) + "\n";
    const notes = [...truncation, ...(unread.length > 0 ? [`${unread.length} source ${unread.length === 1 ? "file was" : "files were"} not read: ${list(unread.map(item => item.path), 5)}.`] : [])];
    return [
        ...result.flatMap(file => [...describe(file, options.maxItems), ""]),
        ...(partial ? [`PARTIAL ${oneLine(notes.join(" "))}`] : []),
        "NOTE Found by reading imports and URLs in the code. Uses that only exist at runtime are not shown.",
    ].join("\n") + "\n";
}

function list(items: string[], limit: number): string {
    return items.length <= limit ? items.join(", ") : `${items.slice(0, limit).join(", ")}, and ${items.length - limit} more`;
}

function rows(items: string[], limit: number): string[] {
    return items.length <= limit ? items : [...items.slice(0, limit), `and ${items.length - limit} more; raise --max-items to see them`];
}

function describe(file: FileContext, limit: number): string[] {
    const lines: string[] = [];
    const add = (label: string, value: string, nested: string[] = []) => {
        lines.push(`  ${label.padEnd(12)}${oneLine(value)}`, ...nested.map(item => `    ${oneLine(item)}`));
    };
    const exported = [
        ...file.exports.map(item => `${item.name} (${item.kind === "type" ? "type, " : ""}line ${item.line})`),
        ...file.exportsAllFrom.map(specifier => `everything from ${specifier}`),
    ];
    add("exports", exported.length > 0 ? list(exported, limit) : "none");
    const importers = file.importedBy.map(item => {
        const names = item.names.includes("*") ? "the whole module" : item.names.join(", ");
        return `${item.path}:${item.line}  ${item.reexports ? "re-exports " : ""}${names}${item.via ? `  (via ${item.via})` : ""}`;
    });
    const users = new Set(file.importedBy.map(item => item.path)).size;
    add("imported by", users === 0 ? "no file found" : `${users} ${users === 1 ? "file" : "files"}`, rows(importers, limit));
    if (file.route) {
        add("route", `${file.route.route}  ${file.route.methods.join(", ") || "no methods found"}`);
        const calls = file.route.calledBy.map(call => `${call.path}:${call.line}  ${call.method ?? "fetch"} ${call.url}`);
        add("called by", calls.length === 0 ? "no fetch found" : `${calls.length} ${calls.length === 1 ? "fetch" : "fetches"}`, rows(calls, limit));
    }
    else if (file.frameworkEntry)
        add("loaded by", "a framework or tool, so it may have no importers");
    add("tests", file.tests.length === 0 ? "none found" : list(file.tests.map(test => test.match === "import" ? test.path : `${test.path} (similar name only)`), limit));
    if (file.env.length > 0) {
        const inventory = file.envInventory;
        add("env", list(file.env.map(item => `${item.name} (line ${item.line}${item.inInventory === false ? `, not in ${inventory}` : ""})`), limit));
    }
    if (file.boundary)
        add("boundary", "auth: review session and access checks after changing this file");
    for (const item of file.unknown) {
        const own = item.paths.length === 1 && item.paths[0] === file.path;
        add("unknown", own ? item.detail : `${list(item.paths, 5)}: ${item.detail.charAt(0).toLowerCase()}${item.detail.slice(1)}`);
    }
    return [oneLine(file.path), ...lines];
}
