# NodeDots Pre-flight CLI

Follow a local change into its connected code, configuration, and tests before pushing.

**Node.js 22+ and Git.** Local advisory analysis; no GitHub connection or web server required.

```sh
npx nodedots check --staged
```

Or install the command:

```sh
npm install --global nodedots
nodedots check
```

Run inside a Git repository with an existing commit. Use `--cwd /path/to/repository` to select another repository. npm may download the CLI on first use; the analysis itself stays local.

### Build from source

```sh
npm ci
npm run cli:build
npm run preflight -- --staged
```

Run `npm run cli:release-check` to test the engine, build a verified archive, install it, and exercise the installed command against TypeScript, React, and Prisma repository fixtures. `npm pack ./packages/cli` produces a portable archive for local installation. The package has no runtime npm dependencies and no install hooks.

## Select the snapshot

```sh
nodedots check                                      # tracked working changes vs HEAD
nodedots check --staged                             # index contents vs HEAD
nodedots check --include-untracked                  # add non-ignored untracked files
nodedots check --base HEAD~1 --head HEAD --format json
nodedots check --staged --fail-on high --require-full
nodedots check --help
```

`--base` is a direct comparison, not an automatic merge-base selection. Both commits must already exist locally. Unborn repositories and unresolved index conflicts produce input errors. Working-tree mode uses index paths and local contents; a staged deletion stays deleted even if an untracked replacement exists unless untracked inclusion is requested. Staged and committed checks ignore dirty local file contents.

## Coding agents

In versions after 0.3.1, `--format agent` prints the same report for a coding agent to act on:

```text
FIX high EXPORT_BREAKAGE_001
  getUser was removed but is still imported
  at src/billing/lookup.ts:1 Head importer references getUser.
  at src/lib/auth.ts:3 (before the change) Base export that no longer exists in head.
  do: restore the export, or update the import at src/billing/lookup.ts:1

STATUS 1 to fix, 0 to review; full coverage. Run again after editing.
```

- `FIX`: the evidence is conclusive and an edit resolves it.
- `REVIEW`: needs judgment, such as a change to an auth file. It can stay after the work is done, so report it to a person instead of looping on it. A `REVIEW` still counts toward `--fail-on`.
- `UNKNOWN` and `SKIPPED`: what the check could not establish. They carry no instruction, and an agent should not act on them.
- `STATUS`: always the last line. `clean` means no findings, full coverage, and nothing unknown. It does not mean the change is safe.

Before an edit, `nodedots context` shows what a file connects to:

```text
$ npx nodedots context lib/auth.ts
lib/auth.ts
  exports     getSession (line 1)
  imported by 3 files
    app/new.ts:1  getSession
    app/page.tsx:1  getSession  (via lib/index.ts)
    lib/index.ts:1  re-exports the whole module
  tests       lib/auth.test.ts
  env         SESSION_KEY (line 1, not in .env.example)
  boundary    auth: review session and access checks after changing this file
```

It reads your working tree, including new files, and takes up to 20 JavaScript or TypeScript files. `--changed` covers every changed file instead. `unknown` lines name code that may use the file but could not be traced. Add `--format json` for scripts.

To set up an agent, run this in your repository:

```bash
npx nodedots init --agents
```

It adds the files for the agents the repository uses (Claude Code, Cursor, or `AGENTS.md` for Codex and others) and never changes a file you already have. [See what each one does](https://github.com/xukobong/nodedots/tree/main/integrations). Other MCP clients can start `npx -y nodedots@0 mcp`, a local server with both commands as read-only tools.

To do it by hand, add [this snippet](https://github.com/xukobong/nodedots/blob/main/integrations/agents-md.md) to your repository's `AGENTS.md` or `CLAUDE.md`. The check uses `--include-untracked` because agents often create files that Git does not track yet.

## Output and exit codes

Terminal and JSON reports include evidence, severity, coverage, skipped files, and unknowns. `--format markdown` renders the same report for job summaries or pull request comments, and `--format github` prints GitHub Actions annotations; the [GitHub Action](../../docs/github-action.md) uses both. JSON schema version is 1; `cliVersion`, snapshot metadata, `advisory`, `exitCode`, and the engine `report` are included. Redirect stdout to retain a report; errors go to stderr.

| Code | Meaning |
| --- | --- |
| 0 | Selected policy passed; default is advisory. This does not establish safety. |
| 1 | A non-uncertain observation meets `--fail-on high`, `medium`, or `low`. |
| 2 | Invalid input, unavailable Git history, or runtime failure. |
| 3 | `--require-full` requested and scope is incomplete or findings were withheld. |

Coverage requirements take precedence over severity gates. Uncertain hypotheses are excluded from finding gates. These flags are opt-in: the CLI does not install hooks, change branch protection, or replace tests and human review.

## Rules

Each finding is produced by one of the deterministic rules below (reported as `ruleId` in JSON output).

| Rule ID | Trigger | Severity | Example |
| --- | --- | --- | --- |
| `API_METHOD_001` | A same-origin `fetch()` call uses an HTTP method that the matching Next.js route does not export. `OPTIONS`, and `HEAD` on a route that exports `GET`, count as handled, as they do in Next.js. | `high` | `fetch("/api/users", { method: "DELETE" })` when `app/api/users/route.ts` only exports `GET` and `POST`. |
| `API_ROUTE_001` | A same-origin `fetch("/...")` call targets a path with no matching parsed Next.js route (App Router `route` files or Pages Router `pages/api/` files). Dynamic, catch-all, and optional catch-all segments match. | `medium` | `fetch("/api/invoices")` after renaming or removing `app/api/invoices/route.ts`. |
| `AUTH_BOUNDARY_001` | A change touches a file on an authentication or authorization boundary (`middleware`, `auth`, `session`, `permission`, or `role`). | `high` | Editing `src/middleware.ts` or `lib/auth.ts`, flagging it for manual review of session and access checks. |
| `ENV_EXAMPLE_001` | A changed file introduces a new literal environment variable absent from the env inventory (the first of `.env.example`, `.env.sample`, `.env.template`, `.env.local.example`, `.env.defaults` found at the repository root, or the file given with `--env-example`). | `medium` | Adding `process.env.CLERK_SECRET_KEY` in `lib/auth.ts` without adding `CLERK_SECRET_KEY` to `.env.example`. |
| `EXPORT_BREAKAGE_001` | A changed file removes or renames an export that another file still imports by name, directly or through `export *` barrel files. | `high` | Removing `getCustomer` from `lib/billing.ts` while `app/checkout/page.tsx` still imports `{ getCustomer }`. |
| `PRISMA_ENUM_001` | A string option list in code overlaps a parsed Prisma `enum` but disagrees with its allowed values. | `high` | Adding `OWNER` to `enum Role` in `prisma/schema.prisma` while a UI list still has `["ADMIN", "MEMBER"]`. |
| `TEST_COVERAGE_001` | A non-framework file adds or modifies a runtime value export with no test file importing it. | `medium` (modified) / `low` (added) | Changing `calculateTax` in `lib/tax.ts` when no test file imports `lib/tax.ts`. |

## Local scope

Deterministic analysis supports selected JavaScript/TypeScript and Prisma patterns and environment inventories. No external AI calls, source uploads, fetching, fixes, or repository-code execution. Git clean filters are not applied to local files. Local checks can examine public or private repositories you can access; hosted beta access rules are separate.

By default, the first available repository-root inventory is used in this order:
`.env.example`, `.env.sample`, `.env.template`, `.env.local.example`, `.env.defaults`.
Use `--env-example PATH` to check a specific non-secret inventory instead.

Private `.env` files, `.dev.vars`, credential extensions, linked paths, generated files, dependencies, binary files, and unsupported changed files are excluded with coverage notes. Do not put secrets in source or example inventories. Limits: 1 MB per file, 500 changed files, 10,000 eligible files, and 100 MB each for Git blobs and working content. Dynamic relationships, unsupported languages, graph limits, and omitted findings remain visible limitations. Source evidence may appear in reports: handle exported output accordingly.

License: Apache-2.0. [Documentation](https://nodedots.com/doc/pre-flight-cli) · [Source](https://github.com/xukobong/nodedots).
