# NodeDots brand kit

## Idea

**Connect the dots before you act.** Every change reaches further than its
diff. The brand shows that one move: a changed node, and the traces it draws to
everything that has to move with it.

The signature graphic is the **dot field**: a quiet grid of dots, one solid
node (the change), and colored traces to labeled files. The trace colors are
the product's finding states, so the graphic is never decoration: red is a
conflict, green is confirmed, amber is missing, violet needs action. The same
geometry is the home-page hero and every banner in this kit.

## Mark and wordmark

The mark ("Trace") is a solid block with a node and its edge cut through to
the corner: a change traced out to where it leads. It is always one color.
The wordmark is always **NodeDots**, set in Geist SemiBold.

- On ink or dark photos: white mark.
- On white or light surfaces: ink mark.
- Lemon (`mark-lemon`, `x-avatar-lemon`) is an alternate for places that need
  a stronger accent. Do not mix lemon and state colors in one composition.

Leave at least one node width of clear space around the mark. Do not stretch,
outline, add shadows, rotate, recolor parts of it, or place text over it.

## Color

| Token | Value | Use |
| --- | --- | --- |
| Ink | `#1a1030` | Banners, icons, light-theme text |
| White | `#ffffff` | Site background, marks and type on ink |
| Muted (dark) | `#a69dbd` | Secondary text on ink |
| Muted (light) | `#5c566e` | Secondary text on white |
| Dot (dark / light) | `#3a2e54` / `#d6d1e3` | The dot grid |
| Confirmed | `#3fbf8a` on ink, `#1e7a55` on white | Trace state |
| Missing | `#e6a23c` on ink, `#a86400` on white | Trace state |
| Conflicting | `#ff8a7a` on ink, `#c23b2e` on white | Trace state |
| Action | `#b4a2ff` on ink, `#5b3fd6` on white | Trace state |
| Lemon | `#d5ef79` | Alternate mark color only |

## Type

Geist for everything; Geist Mono for file paths and commands. PNG exports are
rendered in Geist. Editable SVGs name Geist first and fall back to Inter and
Arial, so they stay self-contained when the font is not installed.

Headlines are sentence case, set tight (−4.5% tracking), two lines at most.
Commands are shown with a muted `$` prompt.

## Voice

Plain and specific. Name the file, the line, the state. Say what works today
and label what doesn't ("Early access", "Planned"). No hype words, no
invented numbers, no claims of safety: NodeDots is advisory.

## Files in `public/brand`

Every asset has an editable `.svg` source and a ready-to-upload `.png`.

**Mark and logo**

- `mark-dark`, `mark-light`, `mark-lemon`: transparent marks, 64 × 64.
- `logo-dark`, `logo-light`: transparent wordmarks, 450 × 100.

**Icons**

- `favicon-16`, `favicon-32`: white mark on an ink tile.
- `apple-touch-icon` (180), `icon-192`, `icon-512`: white mark on ink.
- `icon-maskable-512`: solid ink with a safe centered mark.
- Root `public/favicon.svg`: the bare mark, ink in light browser themes and
  white in dark ones. `public/favicon.ico` is the PNG fallback.

**Sharing cards, 1200 × 630**

- `social-card`: default Open Graph and X card for the site.
- `social-card-light`: the same on white, for decks and light documents.
- `cli-card`: Pre-flight CLI pages and posts.
- `action-card`: GitHub Action pages and posts.
- `vision-card`: roadmap and future directions.

**GitHub**

- `github-social-preview`: 1280 × 640 repository social preview.
- `readme-banner-dark`, `readme-banner-light`: 1280 × 400 README banners,
  swapped by the viewer's color scheme.

**Social profiles**

- `x-avatar`: 400 × 400 white mark on ink; `x-avatar-lemon` is the alternate.
- `x-cover`: 1500 × 500. Copy sits right of center, clear of the avatar.
- `x-pinned-post`: 1200 × 675 image for the pinned post.
- `linkedin-banner`: 1584 × 396. Copy clear of the profile photo.

The downloadable `nodedots-brand-kit.zip` holds all of the above plus this
guide, the social profile kit, and the promotional kit.

## Regeneration

Run `node scripts/generate-brand-assets.cjs` with Playwright available. If
Playwright lives outside this project, set `NODEDOTS_PLAYWRIGHT_MODULE` to its
module path. Exports are deterministic browser renders of the SVG sources.

See [`X-PROFILE-KIT.md`](X-PROFILE-KIT.md) for profile copy,
[`PROMO-KIT.md`](PROMO-KIT.md) for launch and promotional copy, and
[`search-optimization.md`](https://github.com/xukobong/nodedots/blob/main/docs/search-optimization.md) for search metadata.

The mark and name identify NodeDots. They do not imply certification by, or
affiliation with, any other product. Third-party logos keep their own terms.
