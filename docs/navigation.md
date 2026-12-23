# Navigation

`src/config/nav.ts` owns labels, descriptions, destinations, icons, groups, and shared navigation text. It drives the desktop dropdowns, the mobile menu, and the footer. Edit that file to change navigation copy.

## Availability

`src/config/availability.ts` holds the only list of states. Menus, page badges, and the roadmap all read from it.

| State | In the menus | Links to |
| --- | --- | --- |
| Available now | Yes, without a badge | The guide or page for it |
| Early access | Yes, with a badge | `/waitlist` |
| Planned, Exploring | No | Listed on the roadmap, `/vision` |

## Rules

- **Use cases** list only what a released rule reports. Each item links to that rule in the [rule reference](https://nodedots.com/doc/rules). To add one, ship the rule first, then add its entry in `src/content/rules.ts`.
- **Planned features** live in `src/content/roadmap.ts`. An entry with an `href` gets a page at `/product/<name>`.
- **Product names** are Pre-flight CLI, GitHub Action, and Hosted NodeDots. Use them everywhere.
- **The GitHub star count** stays hidden until the repository has 50 stars. The number is in `src/components/navigation/github-button.tsx`.

## Redirects

| From | To | Type |
| --- | --- | --- |
| `/product/pre-flight-cli` | `/doc/pre-flight-cli` | Permanent |
| `/product/why-this-file` | `/product/software-memory` | Permanent |
| `/resources/docs` | `/doc` | Permanent |
| `/resources/security` | `/security` | Permanent |
| `/resources/blog` | `/resources/changelog` | Temporary, until there is a blog |

The `/product/[slug]` pages resolve at request time. The current Cloudflare adapter returned 404s for the static-parameter versions. Unknown names show the site's 404 page, `src/app/not-found.tsx`. Unexpected errors show `src/app/error.tsx`.

## Tests

Run `npm test` and `npm run lint`. The unit tests check that every use case matches a rule, that planned work stays out of the menus, and that keyboard, focus, hover, and scroll behavior work.

To check every internal link against a running server, start the app and run:

```bash
NODEDOTS_NAV_TEST_ORIGIN=http://localhost:3000 npm test
```
