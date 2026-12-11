# Contributing to NodeDots

Thanks for helping. NodeDots traces a code change through the code,
configuration, and tests it touches. The most useful contributions make that
trace more accurate: a connection it missed, a finding that was noise, or a
pattern it doesn't understand yet.

There is no CLA or sign-up. If you can run Node and Git, you can contribute.

## Ways to help

- **Report a missed connection.** A change that should have produced a finding
  but didn't. A small repro is worth more than a long description.
- **Report a noisy finding.** A finding that was wrong or unhelpful, with the
  change that caused it.
- **Pick up an issue** labeled
  [`good first issue`](https://github.com/xukobong/nodedots/labels/good%20first%20issue)
  or [`help wanted`](https://github.com/xukobong/nodedots/labels/help%20wanted).
  Comment that you're taking it so nobody duplicates the work.
- **Improve the docs** where something confused you.

For anything larger than a small fix, open an issue first so we can agree on
the approach before you spend time on it.

## Set up

You need **Node.js 22 or newer** and Git.

```bash
git clone https://github.com/xukobong/nodedots.git
cd nodedots
npm ci
```

## Where things live

```text
packages/engine/src/   The analysis engine
  extract.ts           Reads a file with the TypeScript compiler: imports, exports, env refs, tests
  resolve.ts           Resolves import paths, including tsconfig/jsconfig aliases
  graph.ts             Connects changed files to the files that depend on them
  rules.ts             Deterministic rules that turn connections into findings
  eligibility.ts       Which files are analyzed, and as what kind
  fixtures.ts          Small example repositories used by the tests
  eval.test.ts         Scenario expectations: which rules each fixture must trigger
src/cli/               The nodedots command: options, Git snapshots, output
packages/cli/          The published npm package
action.yml             The GitHub Action
docs/                  Guides and product documents
src/app, src/components  The website (nodedots.com)
```

## Make a change

1. Fork the repository, or create a branch if you have access.
2. Keep the change focused on one thing.
3. **If you change what the engine reports**, add a test that shows it:
   - For a parsing or resolution change, add a unit test next to the code
     (`extract.test.ts`, `resolve.test.ts`).
   - For a new or changed finding, add a small scenario to `fixtures.ts` and
     an expectation to `eval.test.ts`. Use synthetic code, not code from a
     private repository.
4. Run the checks:

   ```bash
   npm run cli:test      # engine and CLI tests (fast)
   npm test              # everything
   npm run lint
   npx tsc --noEmit
   ```

   To try your change as the real command:

   ```bash
   npm run cli:build
   npm run preflight -- --staged
   ```

5. Open a pull request. Say what changed, why, and how you checked it, and link
   the issue it closes. CI runs the checks above plus a production build of the
   site (the **Checks** job) and NodeDots itself (**Pre-flight**). Both must pass
   before merging.

## What we look for in a pull request

- Findings stay honest. A rule reports only what it can show with a file and
  line; when it can't be sure, it says so (an `uncertain` finding or an
  unknown), rather than guessing.
- No new runtime dependencies in the engine or CLI without discussing it first.
  The published package has none today.
- The engine never executes repository code, makes network calls, or reads
  private `.env` files.
- Tests pass on Node 22. CI also runs them on 24 and 26, and on macOS and
  Windows.

## Reporting a security issue

Please don't open a public issue for a vulnerability.
[Report it privately](https://github.com/xukobong/nodedots/security/advisories/new)
through GitHub instead, or, if that form isn't available, ask for a private
channel at [nodedots.com/contact](https://nodedots.com/contact). See
[SECURITY.md](SECURITY.md) for what to include.

## License

NodeDots is licensed under [Apache 2.0](LICENSE). Contributions you submit for
inclusion are licensed under the same terms (see the
[licensing policy](docs/licensing.md)). Only submit work you have the right to
share.
