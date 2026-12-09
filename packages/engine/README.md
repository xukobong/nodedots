# @nodedots/engine

The NodeDots change-impact engine: static extraction, relationship graph,
deterministic rules, bounded enrichment, and report assembly.

The engine is plain TypeScript for Node.js 22+. It has no web-framework,
Cloudflare, database, or GitHub dependencies: callers pass file contents in
and receive an `ImpactReport` back.

```ts
import { analyze } from "@nodedots/engine";

const report = await analyze({
  files: [{ path: "app/page.tsx", content: "…" }],
  changes: [{ path: "lib/env.ts", base: "…", head: "…" }],
});
```

## Entry points

| Import | Contents |
| --- | --- |
| `@nodedots/engine` | `analyze` and its options |
| `@nodedots/engine/types` | Report, finding, evidence, and input types |
| `@nodedots/engine/extract` | Syntax extraction (TypeScript parser), route and inventory parsers |
| `@nodedots/engine/eligibility` | File eligibility rules and analysis budgets |
| `@nodedots/engine/resolve` | Module resolution from tsconfig/jsconfig `paths`, `baseUrl`, and `extends` |
| `@nodedots/engine/ai` | Enrichment providers and the publication gate |
| `@nodedots/engine/fixtures` | Scenario fixtures used by tests, evals, and demos |

The package is consumed as TypeScript source inside this repository (the
web app, CLI bundle, and tests compile it). It is not published to npm yet.

## Checks

```sh
npm run typecheck --workspace @nodedots/engine
npm test --workspace @nodedots/engine
```
