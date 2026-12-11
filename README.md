<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/readme-banner-dark.png" />
    <img src="public/brand/readme-banner-light.png" alt="NodeDots: Connect the dots before you act. A changed file, lib/auth.ts, traced to four connected files: billing/lookup.ts still reads the old session, login/page.ts uses the new one, .env.example is missing a key, and auth.test.ts tests the old session shape." width="100%" />
  </picture>
</p>

<h1 align="center">NodeDots</h1>

<p align="center">
  <strong>Connect the dots before you act.</strong><br />
  Trace a change through the code, configuration, and tests it touches, and see what has to move with it.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/nodedots"><img src="https://img.shields.io/npm/v/nodedots?color=1a1030&label=npm" alt="npm version" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-1a1030" alt="License: Apache 2.0" /></a>
  <img src="https://img.shields.io/badge/node-%E2%89%A522-1a1030" alt="Node.js 22 or newer" />
  <a href="https://github.com/xukobong/nodedots/stargazers"><img src="https://img.shields.io/github/stars/xukobong/nodedots?style=flat&color=1a1030" alt="GitHub stars" /></a>
</p>

<p align="center">
  <a href="https://nodedots.com">Website</a> ·
  <a href="https://nodedots.com/doc">Documentation</a> ·
  <a href="#check-before-you-push">CLI</a> ·
  <a href="#check-every-pull-request">GitHub Action</a> ·
  <a href="https://nodedots.com/vision">Roadmap</a> ·
  <a href="https://x.com/nodedots">X</a>
</p>

---

```sh
npx nodedots check --staged
```

## Every change reaches further than its diff

You replace Firebase Auth with Clerk. Login works. Sessions work. The pull request looks ready.

But `billing/lookup.ts` still looks up customers by the Firebase UID, `.env.example` never got `CLERK_SECRET_KEY`, and `auth.test.ts` still tests the old session shape.

**NodeDots follows a change into the code around it.** It reads both versions of each changed file with the TypeScript compiler, walks the imports, path aliases, environment variables, and tests that reach it, and reports what has to move with the change. Each finding cites the file and line it rests on. What it cannot verify, it lists as unknown.

## Available now

| | What it does | Start |
| --- | --- | --- |
| **Pre-flight CLI** | Checks staged files, your working tree, or any two commits before you push. Text, JSON, Markdown, or GitHub-annotation output, with optional failure policies. | `npx nodedots check` · [guide](packages/cli/README.md) |
| **GitHub Action** | Runs the same check on every pull request. Findings appear inline on the changed lines and as a job summary. | `uses: xukobong/nodedots@main` · [guide](docs/github-action.md) |

Both are free and open source. No account, no upload: the analysis runs where your code already is, and it never runs your code.

### In early access and planned

| Status | Feature |
| --- | --- |
| Early access | Hosted pull request impact reports, AI change verification, automatic reviews |
| Planned | Software memory, architecture-drift checks |
| Exploring | Connecting the dots beyond code |

The [roadmap](https://nodedots.com/vision) has details. To hear when early access opens, [leave your email](https://nodedots.com/waitlist).

### Five states, one connected view

| State | Meaning |
| --- | --- |
| **Confirmed** | Supported evidence agrees. |
| **Missing** | An expected part is absent from the checked scope. |
| **Conflicting** | Connected parts disagree. |
| **Uncertain** | Evidence is incomplete or the conclusion needs verification. |
| **Action required** | A decision or follow-up is needed. |

Analysis is advisory. Partial or unsupported scope is reported explicitly, and no findings in the checked scope does not mean a change is safe. Keep tests and human review in the workflow.

## Check before you push

The local CLI shares the deterministic engine and needs no web server or GitHub connection. Node.js 22+ and Git are required. Release checks cover Linux, Windows, and macOS on Node 22, 24, and 26.

```sh
npx nodedots check --staged
npx nodedots check --cwd /path/to/repository
```

Use `--format json` for structured output, `--base REF --head REF` for commit comparisons, and optional `--fail-on high --require-full` policies. Read the [CLI guide](packages/cli/README.md) for installation, scope, and exit codes.

## Check every pull request

The [GitHub Action](docs/github-action.md) runs the same CLI in your workflow, annotates findings inline on the pull request, and writes a report to the job summary. It needs no app installation or token, and source stays on the runner.

```yaml
- uses: actions/checkout@v6
- uses: xukobong/nodedots@main
  with:
    fail-on: none
```

## How it works

```text
Change: staged files, working tree, two commits, or a pull request
   ↓  parse both versions with the TypeScript compiler
Changed exports and behavior
   ↓  follow imports, path aliases, environment variables, and tests
Connected files
   ↓  deterministic rules
Findings with evidence, a next step, and a list of unknowns
```

Start with the [engine](packages/engine), [GitHub pipeline](src/github), and [report viewer](src/reports). The [architecture](docs/07-system-architecture.md) and [evidence policy](docs/15-ai-safety-confidence-and-evidence-policy.md) explain the intended design and its boundaries.

## Quick start

Use **Node.js 22 or newer** and npm. Run these commands from a fresh clone:

```bash
git clone https://github.com/xukobong/nodedots.git
cd nodedots
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) for the site.

To explore fixture-backed product reports, add the following to a local `.env.local` file, then restart the development server:

```dotenv
PRODUCT_PREVIEW_ENABLED=1
```

Open [localhost:3000/reports](http://localhost:3000/reports). Fixture reports need no GitHub or AI-provider credentials. Keep the preview flag disabled on the public production deployment.

Local signup testing also requires the D1 migration:

```bash
npm run cf:db:local
```

GitHub ingestion, Postgres persistence, and email delivery require their own configuration. Follow the [development guide](docs/development.md) and [Cloudflare launch guide](docs/cloudflare-waitlist-launch.md) when enabling them.

## Built with

**Next.js · React · TypeScript · Tailwind CSS · Vitest**

The site runs on **Cloudflare Workers + D1** through OpenNext. Product ingestion supports **Postgres** persistence; local report exploration uses built-in fixtures.

```text
packages/engine/            @nodedots/engine: extraction, graph, rules, enrichment, evals
packages/cli/               The published nodedots CLI package
src/github/                 Webhooks, snapshots, outbox, and check-run integration
src/reports/                Reports, storage, feedback, and preview gating
src/components/             Marketing, navigation, and report interfaces
src/db/                     SQL migrations and Postgres adapters
src/waitlist/               D1 signup storage and confirmation delivery
docs/                       Product direction, architecture, and operating guides
```

## What is next

The CLI and the Action are the foundation. Hosted pull request reports are next, then **software memory** and **architecture-drift** checks. See the [roadmap](https://nodedots.com/vision), the [changelog](packages/cli/CHANGELOG.md), and the [product vision](docs/01-product-vision-and-strategy.md). The 24 product documents include proposals and launch targets; they are not a list of capabilities already available.

## Contributing

Read the [contributing guide](CONTRIBUTING.md) for setup, where things live, and what we look for in a pull request. Good starting points include a reproducible missed connection, a noisy finding, a small extraction rule, an accessibility improvement, or a clearer example.

1. [Open an issue](https://github.com/xukobong/nodedots/issues) with the problem and expected behavior. Discuss larger changes before implementing them.
2. Work in a branch or fork. Keep changes focused and add an evaluation fixture when changing analysis behavior.
3. Run the relevant checks, then open a pull request explaining the change and how you verified it.

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```

Use synthetic or public examples in issues and fixtures. Keep private repository content and credentials out of contributions. Original contributions submitted for inclusion follow the project's [Apache 2.0 licensing policy](docs/licensing.md).

If NodeDots catches something for you, **star the repository**, share the scenario in an issue, or [tell us on X](https://x.com/nodedots).

## Documentation

| Start here | Go deeper |
| --- | --- |
| [CLI guide](packages/cli/README.md) | Install, select a snapshot, output formats, and exit codes. |
| [GitHub Action](docs/github-action.md) | Inputs, compared commits, annotations, and failure policies. |
| [Product vision](docs/01-product-vision-and-strategy.md) | Why NodeDots exists and where it goes beyond code. |
| [Development guide](docs/development.md) | Local ingestion, persistence, enrichment, and demo playback. |
| [Architecture](docs/07-system-architecture.md) | Intended system design and component responsibilities. |
| [Evidence policy](docs/15-ai-safety-confidence-and-evidence-policy.md) | Confidence, uncertainty, and limits on AI inference. |
| [Brand kit](docs/brand-kit.md) | Logo, colors, banners, social and promotional assets. |
| [Full documentation index](docs/README.md) | All 24 product and engineering documents. |

## License

Original NodeDots code and documentation are licensed under **[Apache License 2.0](LICENSE)** unless explicitly identified otherwise. See [NOTICE](NOTICE) and the [licensing policy](docs/licensing.md).

Commercial use, modification, and redistribution are permitted, including commercial forks and hosted services. Third-party materials retain their own licenses and notices; the source-code license does not grant general trademark rights or change customer data ownership. Hosted-service pricing and terms remain separate.
