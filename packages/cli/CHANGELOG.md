# Changelog

## 0.3.1 (2026-12-14)

Fewer false findings and one breakage that used to go unseen. Thank you, @monchorox, @Furox-Art, @flaviomartil, and @Aaryanvyas.

- `API_METHOD_001` no longer reports `HEAD` requests to routes that export `GET`, or `OPTIONS` requests to any route. Next.js answers both on its own. A `HEAD` request to a route that exports neither `GET` nor `HEAD` is still reported (#36).
- Catch-all (`[...slug]`) and optional catch-all (`[[...slug]]`) route segments now match the URLs they serve, so fetches to them no longer trigger `API_ROUTE_001` (#37).
- Recognizes Pages Router API routes in `pages/api/` and `src/pages/api/`, so fetches to them no longer trigger `API_ROUTE_001`. `index` files map to their folder, dynamic and catch-all segments match as they do for App Router routes, and a handler with no method exports accepts any method (#35).
- `EXPORT_BREAKAGE_001` follows removed exports through `export * from` barrel files, including chains of barrels, to the files that import them by name. A name that the barrel still exports some other way is not reported. A barrel whose local re-export can't be resolved puts the import under Unknown instead of passing silently (#32). A removed `default` export is not reported through `export *`, which never forwards `default` (#46). A barrel that reaches the changed file but also re-exports a local file that can't be resolved now puts the import under Unknown, because that file may still provide the name (#47).

## 0.3.0 (2026-12-12)

The first release with outside contributions. Thank you, @Numxhaux and @oladosuabayomi.

- Recognizes `.mts` and `.cts` files as TypeScript source, and `.test`/`.spec` files with those extensions as tests (#9).
- Detects environment variables read through `Bun.env.KEY`, `Bun.env["KEY"]`, destructuring from `Bun.env`, and `Deno.env.get("KEY")` (#20).
- Finds the env inventory without a flag: the first of `.env.example`, `.env.sample`, `.env.template`, `.env.local.example`, and `.env.defaults` at the repository root. Findings name the file that was used. `--env-example PATH` still takes priority, and an explicit path that is missing is reported instead of falling back to `.env.sample` (#21).
- `.env.template`, `.env.local.example`, and `.env.defaults` are now read as inventories. Earlier versions skipped them as private configuration.
- The README documents each rule ID with its trigger, severity, and an example (#23).

## 0.2.0 (2026-12-10)

First public release.

- Reads imports and exports with the TypeScript compiler instead of pattern matching.
- Resolves import paths through `tsconfig.json` and `jsconfig.json`.
- Reports only the exports whose behavior changed. Formatting and comment edits no longer count as changes.
- Adds CI output formats and a GitHub Action that posts a summary on each pull request.

## 0.1.0

An early preview. It was withdrawn from npm, so its version number can't be reused. 0.2.0 is the first public release.
