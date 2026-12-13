# NodeDots product facts

Updated 10 December 2026. Canonical site: https://nodedots.com

## In one sentence

NodeDots traces a code change through the code, configuration, and tests it touches, and reports what has to change with it, citing the file and line for each finding.

## Available now

| Product | What it is | How to use it |
| --- | --- | --- |
| Pre-flight CLI | Local command-line check of staged files, the working tree, or two commits | `npx nodedots check --staged` |
| GitHub Action | The same check on every pull request, with inline annotations and a job summary | `uses: xukobong/nodedots@main` |

- Price: free. License: Apache 2.0. Source: https://github.com/xukobong/nodedots
- npm package: `nodedots`, version 0.3.0 (12 December 2026). The first public release was 0.2.0 on 10 December 2026.
- Languages: TypeScript and JavaScript, plus selected Prisma schema, environment-variable, and test-import patterns.
- Requirements: Node.js 22 or later and Git. Release checks pass on Linux, macOS, and Windows with Node 22, 24, and 26.
- Output: text, JSON, Markdown, or GitHub annotations. Optional `--fail-on high|medium|low` and `--require-full` policies.
- No account, sign-in, or token. Source code is not uploaded and no external AI service is called.

## How it works

1. Parses both versions of each changed file with the TypeScript compiler and compares exports. Reformatting and comments are not behavior changes.
2. Follows changed exports through imports, `tsconfig.json`/`jsconfig.json` path aliases, environment-variable references, and tests.
3. Applies deterministic rules and reports findings with evidence (file and line), a severity, a state, and a next step.
4. Lists what it could not verify as unknown, and reports skipped files and coverage.

Finding states: Confirmed, Missing, Conflicting, Uncertain, Action required.

## Early access (not generally available)

Hosted pull request impact reports, AI change verification (checking what a coding agent changed), and automatic reviews on each new commit. Sign up: https://nodedots.com/waitlist

## Planned

Software memory (why a file exists and what changes with it) and architecture-drift checks.

## What NodeDots does not do

- It does not execute repository code, apply fixes, merge, or install Git hooks.
- It does not prove a change is safe. "No findings" describes only the checked scope.
- It does not replace tests, linters, type checking, or human review.
- It does not support languages other than TypeScript and JavaScript today.

## Limits

1 MB per file, 500 changed files, 10,000 eligible files. Dynamic relationships, unsupported patterns, generated files, dependencies, binaries, and private `.env` files are excluded and reported as coverage notes.

## Contact

Issues: https://github.com/xukobong/nodedots/issues · X: https://x.com/nodedots · LinkedIn: https://www.linkedin.com/company/nodedots/
