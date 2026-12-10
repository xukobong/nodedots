# NodeDots search and sharing implementation

## What is implemented

Updated 10 December 2026 for the "Connect the dots before you act" direction,
with the CLI and GitHub Action as the available products.

- **Titles and descriptions**: every public page sets a unique title,
  description, and canonical URL through `pageMetadata` in
  `src/lib/site-metadata.ts`. Live doc guides are titled by product
  ("Pre-flight CLI: Check before you push | NodeDots Docs").
- **Sharing cards**: Open Graph and X large-image cards with matching alt text.
  The home page and most pages use `social-card.png`; the CLI guide and
  changelog use `cli-card.png`; the Action guide uses `action-card.png`; the
  roadmap uses `vision-card.png`. All are 1200 × 630.
- **Structured data** (`src/components/site-structured-data.tsx`): Organization
  (with X, GitHub, and npm in `sameAs`), WebSite, two SoftwareApplication
  entries (the CLI, with its version read from `packages/cli/package.json`, and
  the Action), SoftwareSourceCode, and a WebPage or TechArticle per page. Doc
  guides, the roadmap, and About add a BreadcrumbList. The home page adds an
  FAQPage built from the same source as the visible FAQ. The only offer is the
  true one: free. No ratings, reviews, user counts, or dates are invented.
- **Sitemap** (`src/app/sitemap.ts`): home, docs and every guide, roadmap,
  early access, pricing, about, contact, changelog, and legal pages. The CLI
  guide and docs index carry the highest priority after home.
- **Robots** (`src/app/robots.ts`): public pages are open to all crawlers. AI
  search and answer agents (OpenAI, Anthropic, Perplexity, Google-Extended,
  Applebot-Extended, Bing, DuckDuckGo) are named explicitly with the same
  rules, so the policy is visible. API, report, onboarding, and workspace
  routes are excluded. This keeps the existing open policy; it does not opt in
  to anything new.
- **Machine-readable summaries**: `llms.txt` (an index following the llms.txt
  format), `llms-full.txt` (facts, FAQ, CLI and Action usage, an example, and
  how to describe NodeDots), and `product-facts.md` (scope, limits, and what
  NodeDots does not do).
- **Icons and manifest**: one-color SVG favicon, ICO and PNG fallbacks, app
  icons, and a manifest with the current description.
- **IndexNow**: `scripts/submit-indexnow.mts` notifies the canonical pages
  after a content deployment. A 202 is receipt, not indexing.
- **GitHub**: README banner (light and dark), a 1280 × 640 social preview to
  upload in repository settings, and suggested About text and topics in
  `docs/x-profile-kit.md`.

## SEO, AIO, and GEO approach

Here, AIO means AI-search optimization and GEO means generative-engine
optimization, not geographic targeting. The implementation focuses on visible,
specific answers, server-rendered content, public crawl access, consistent
entity names, citations to the canonical site, and truthful availability.

`llms.txt` is an optional reader/tool convenience, not a search-engine standard
or a guarantee of indexing, ranking, or AI citations. The site has no hidden
keyword pages, fake reviews, fabricated customer logos, unsupported country
claims, or duplicated landing pages for search manipulation.

Google says the same foundational SEO practices apply to AI features:
[AI features and your website](https://developers.google.com/search/docs/appearance/ai-features).
Structured data should match visible content:
[Introduction to structured data](https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data).
OpenAI documents separate search and training crawlers:
[OpenAI crawler overview](https://developers.openai.com/api/docs/bots).
URL-change notifications follow the [IndexNow protocol](https://www.indexnow.org/documentation).

## Remaining account-level setup

These require the owner's search-platform accounts; no verification values,
tokens, or account connections were supplied, so no submission is claimed.

1. In Google Search Console, add a Domain property for `nodedots.com`. Add the
   exact verification TXT value Google provides to Cloudflare DNS, then verify.
2. Submit `https://nodedots.com/sitemap.xml`. Inspect the home, CLI guide, and
   Action guide URLs and request indexing through Search Console where appropriate.
3. Add the site to Bing Webmaster Tools (or import the verified Search Console
   property), and submit the same sitemap.
4. Check Cloudflare's AI-crawler/WAF settings and actual crawler requests.
   A public response to a simulated user agent cannot establish that real
   verified crawlers pass every firewall rule.
5. Use Google's Rich Results Test and Search Console after publication. The
   application's JSON-LD is semantically descriptive; not every type or
   prelaunch application qualifies for a Google rich-result feature.
6. Inspect social previews after publication. X and other services may retain
   cached cards until they recrawl; changing metadata does not force refresh.

## Editorial maintenance

- Update the FAQ, product facts, and social copy when launch details are confirmed.
- Keep supported-language and code-handling claims aligned with the actual product.
- Publish concrete examples with evidence instead of generic keyword articles.
- Use content coverage and real search impressions/clicks to guide future pages.
- Add analytics only with an agreed measurement and privacy policy; no tracking
  provider is introduced by this task.

The owner still needs to confirm pricing, date, language/framework coverage,
repository permissions and execution behavior, code/security/retention policies,
waitlist retention, operator identity, and privacy contact.

## Verification and deployment

On 2026-10-08, lint and the Cloudflare production build passed. Browser checks
verified all five public page entry points, canonical/Open Graph/X metadata,
JSON-LD matching visible FAQ answers, crawler-readable HTML, sitemap exclusions,
private-route noindex headers, manifest, every PNG's dimensions, favicon and
machine-readable assets. Mobile title-case headlines remain two lines at 360px,
and signup remains in the first screen. Brand gallery and ZIP downloads were checked.

Deployed Worker version: `87ad363e-e3f4-4625-93d9-94a9f712b8d7`.
IndexNow received the four canonical URLs with HTTP 202; key validation is pending.
This is not confirmation of indexing. X assets and copy are prepared; no X profile
settings or posts were published. Local development was restored at localhost:3000.
