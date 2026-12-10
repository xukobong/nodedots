# NodeDots promotional kit

Copy and assets for launches, posts, and write-ups. Everything here describes
what works today. Drafts only: nothing has been posted.

## The message

**Connect the dots before you act.**

Every change reaches further than its diff. NodeDots traces a change through
the code, configuration, and tests it touches, and shows you what has to move
with it, with the evidence.

### Three things to say every time

1. **It follows the change outward.** Imports, path aliases, environment
   variables, and tests that reach the changed code.
2. **It shows its evidence.** Every finding cites a file and line. What it
   cannot verify, it lists as unknown.
3. **It runs where your code is.** Free, open-source CLI and GitHub Action. No
   account, no upload, and it never runs your code.

### Facts you can use

| Fact | Value |
| --- | --- |
| Available now | Pre-flight CLI (`npx nodedots check`), GitHub Action (`xukobong/nodedots@main`) |
| Price and license | Free, Apache 2.0 |
| Languages | TypeScript and JavaScript |
| Requirements | Node.js 22+ and Git; release checks on Linux, macOS, and Windows |
| How it reads code | TypeScript compiler; resolves `tsconfig.json` and `jsconfig.json` paths |
| Output | Text, JSON, Markdown, GitHub annotations; optional `--fail-on` policies |
| Current version | `nodedots` 0.2.0 on npm |
| Early access | Hosted pull request reports, AI change verification, automatic reviews |
| Planned | Software memory, architecture drift |

### Do not claim

- That a change is safe, or that NodeDots finds every issue. It is advisory.
- Languages other than TypeScript and JavaScript.
- Prices, dates, customer counts, benchmarks, or certifications.
- That early-access or planned features are available.

## Boilerplate

**One line (under 60 characters)**: Trace a code change to everything it touches.

**25 words**: NodeDots traces a code change through the code, configuration, and
tests it touches, and shows what has to move with it. Free, open-source CLI and
GitHub Action.

**60 words**: Every change reaches further than its diff. NodeDots reads a
change with the TypeScript compiler, follows it through imports, path aliases,
environment variables, and tests, and reports what has to move with it. Each
finding cites the file and line it rests on, and anything it can't verify is
listed as unknown. The Pre-flight CLI and GitHub Action are free and open
source under Apache 2.0.

## Launch posts

### Show HN

Title:

```text
Show HN: NodeDots – trace a code change to the files that have to move with it
```

Body:

```text
I kept merging changes that were correct on their own and wrong for the code around them: a renamed session field that billing still read, an environment variable nobody added to .env.example, a test still asserting the old shape.

NodeDots is a CLI that reads a change (staged, working tree, or two commits) with the TypeScript compiler, compares exports between the two versions, and follows the changed ones through imports, tsconfig path aliases, environment variables, and tests. It reports what has to move with the change, citing the file and line for each finding. What it can't verify, it lists as unknown instead of guessing.

  npx nodedots check --staged

There's also a GitHub Action that posts the same findings as annotations on the pull request. Both run locally or on your runner; nothing is uploaded and your code is never executed.

TypeScript and JavaScript only for now. Apache 2.0. I'd especially like to hear about changes it misses or findings that are noise.

https://github.com/xukobong/nodedots
```

### X thread

```text
1/ Every change reaches further than its diff.

NodeDots traces a change through the code, config, and tests it touches, and tells you what has to move with it.

npx nodedots check --staged
```

```text
2/ Swap Firebase Auth for Clerk. Login works.

But billing/lookup.ts still reads session.uid, .env.example never got CLERK_SECRET_KEY, and auth.test.ts tests the old session shape.

That's the gap NodeDots is built for.
```

```text
3/ Each finding cites the file and line it rests on. What it can't verify, it lists as unknown. No guessing, no "looks good to me".
```

```text
4/ Add it to every pull request with the GitHub Action. Findings show up inline on the changed lines. No token, no account.

Free and open source, for TypeScript and JavaScript.
https://github.com/xukobong/nodedots
```

Images: `cli-card.png` on post 1, `action-card.png` on post 4.

### LinkedIn

```text
Most review tools look at the diff. The bugs I've shipped lived next to it.

A renamed field that another module still read. A new environment variable nobody documented. A test that kept passing against the old behavior.

NodeDots traces a change through the code, configuration, and tests it touches, and shows what has to move with it, citing the file and line for every finding.

Available today, free and open source: a CLI (npx nodedots check) and a GitHub Action, for TypeScript and JavaScript.

https://nodedots.com
```

Image: `social-card.png`.

### Reddit (r/typescript, r/javascript, r/node)

Read each community's self-promotion rules first, and post as a maker asking
for feedback, not as an ad.

```text
Title: I built a CLI that traces a TypeScript change to the files that have to change with it

It reads a change with the TypeScript compiler, finds which exports actually changed behavior (formatting and comments don't count), then follows them through imports, tsconfig paths, env vars, and tests. Findings cite file and line; anything unverifiable is listed as unknown.

npx nodedots check --staged

Open source (Apache 2.0). Looking for cases it misses and findings that are noise: https://github.com/xukobong/nodedots
```

### Product Hunt

- Name: **NodeDots**
- Tagline: **Trace a code change to everything it touches**
- Topics: Developer Tools, Open Source, GitHub
- Gallery: `social-card.png`, `cli-card.png`, `action-card.png`, a CLI recording
- First comment: use the Show HN body above, shortened to its first two
  paragraphs and the command.

### Newsletter or changelog blurb

```text
NodeDots 0.2.0 is out. The Pre-flight CLI now reads code with the TypeScript compiler, resolves tsconfig paths, reports only exports whose behavior changed, and ships with a GitHub Action that annotates pull requests. npx nodedots check
```

## Demo recording

A 30-second terminal recording for posts and Product Hunt:

1. (0–5s) A repository with a staged change to `lib/auth.ts`.
2. (5–15s) Run `npx nodedots check --staged`. Output appears.
3. (15–25s) Hold on the `MISSING` finding and its `.env.example` evidence line.
4. (25–30s) End card: `social-card.png`.

Record at 1280 × 720 or larger, with a large terminal font. Use a synthetic or
public repository only.

## Assets

All in `public/brand/` (and in `nodedots-brand-kit.zip`):

| Use | File |
| --- | --- |
| General sharing | `social-card.png`, `social-card-light.png` |
| CLI posts | `cli-card.png` |
| Action posts | `action-card.png` |
| Roadmap posts | `vision-card.png` |
| X pinned post | `x-pinned-post.png` |
| Repository preview | `github-social-preview.png` |
| Logos | `logo-dark.svg`, `logo-light.svg`, `mark-*.svg` |

## Links and tracking

Link to `https://nodedots.com` or the repository. When tracking a campaign, add
`?utm_source=<site>&utm_medium=social&utm_campaign=<name>`, for example
`?utm_source=hn&utm_medium=social&utm_campaign=cli-0.2`. Never put tracking
parameters on links to the npm package or GitHub.
