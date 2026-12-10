# Changelog

## 0.2.0 (2026-12-10)

First public release.

- Reads imports and exports with the TypeScript compiler instead of pattern matching.
- Resolves import paths through `tsconfig.json` and `jsconfig.json`.
- Reports only the exports whose behavior changed. Formatting and comment edits no longer count as changes.
- Adds CI output formats and a GitHub Action that posts a summary on each pull request.

## 0.1.0

An early preview. It was withdrawn from npm, so its version number can't be reused. 0.2.0 is the first public release.
