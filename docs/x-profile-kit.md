# NodeDots social profile kit

Ready-to-use profile copy and images for X, GitHub, and LinkedIn. These are
prepared drafts: nothing here has been uploaded or posted to any account.

## X (@nodedots)

- Display name: **NodeDots**
- Website: **https://nodedots.com**
- Avatar: `public/brand/x-avatar.png` (400 × 400)
- Header: `public/brand/x-cover.png` (1500 × 500)
- Location: leave blank.

### Bio

```text
Connect the dots before you act. NodeDots traces a code change through the files, config, and tests it touches. Free, open-source CLI and GitHub Action ↓
```

Alternative:

```text
Every change reaches further than its diff. See what has to move with it before you push. npx nodedots check
```

### Pinned post

```text
Every change reaches further than its diff.

NodeDots traces a change through the code, config, and tests it touches, and tells you what has to move with it. Each finding cites a file and line.

Free and open source, for TypeScript and JavaScript:

npx nodedots check --staged

https://nodedots.com
```

Attach `public/brand/x-pinned-post.png`. Alt text:

```text
NodeDots: Connect the dots before you act. A changed file, lib/auth.ts, traced to four files: billing/lookup.ts still reads session.uid, login/page.ts uses the new session, .env.example is missing CLERK_SECRET_KEY, and auth.test.ts tests the old session shape.
```

First reply:

```text
Add it to every pull request with the GitHub Action. Findings show up inline on the changed lines. No token, no account, and your source stays on the runner.

https://github.com/xukobong/nodedots/blob/main/docs/github-action.md
```

## GitHub (xukobong/nodedots)

- **About**: `Connect the dots before you act. Trace a code change through the code, config, and tests it touches. CLI and GitHub Action for TypeScript and JavaScript.`
- **Website**: `https://nodedots.com`
- **Topics**: `change-impact-analysis`, `code-review`, `static-analysis`, `typescript`, `javascript`, `github-actions`, `cli`, `pull-requests`, `developer-tools`, `nodejs`
- **Social preview**: Settings → General → Social preview → upload
  `public/brand/github-social-preview.png` (1280 × 640).
- The README banner switches between `readme-banner-light.png` and
  `readme-banner-dark.png` with the reader's theme.

## LinkedIn

- Banner: `public/brand/linkedin-banner.png` (1584 × 396).
- Logo: `public/brand/icon-512.png`.
- Tagline: `Connect the dots before you act. Change-impact analysis for code.`
- About:

```text
Every change reaches further than its diff. NodeDots traces a code change through the code, configuration, and tests it touches, and shows what has to move with it, with the evidence.

Available today, free and open source under Apache 2.0: the Pre-flight CLI (npx nodedots check) and the GitHub Action, for TypeScript and JavaScript. Hosted pull request reports are in early access.
```

## Publishing sequence

1. Upload avatars and banners; check desktop and mobile crops.
2. Set bios, website fields, and GitHub topics.
3. Upload the GitHub social preview.
4. Post and pin the X post with its image and alt text, then add the reply.

Do not announce pricing, dates, customer counts, language support beyond
TypeScript and JavaScript, or security claims until the owner confirms them.

Sizes: X recommends 400 × 400 avatars and 1500 × 500 headers
([X help](https://help.x.com/en/managing-your-account/how-to-customize-your-profile)).
GitHub recommends a 1280 × 640 social preview
([GitHub docs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview)).
