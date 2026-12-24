/** Release notes for /resources/changelog. Notes may use `code` and [links](/path). */
export type Release = {
  version: string;
  /** ISO date; a month alone when the day isn't known. */
  date: string;
  summary: string;
  notes: string[];
  /** GitHub usernames of people whose changes are in the release. */
  contributors?: string[];
  link?: { href: string; label: string };
};

const npm = (version: string) => ({ href: `https://www.npmjs.com/package/nodedots/v/${version}`, label: "View on npm" });
const rule = (id: string) => `[${id}](/doc/rules#${id})`;

export const releases: readonly Release[] = [
  {
    version: "0.3.1",
    date: "2026-12-14",
    summary: "Fewer false findings, and one kind of breakage that used to go unseen. Every fix came from a first-time contributor.",
    contributors: ["monchorox", "Furox-Art", "flaviomartil", "Aaryanvyas"],
    link: { href: "https://github.com/xukobong/nodedots/releases/tag/v0.3.1", label: "View on GitHub" },
    notes: [
      `${rule("API_METHOD_001")} no longer reports \`HEAD\` requests to routes that export \`GET\`, or \`OPTIONS\` requests to any route. Next.js answers both on its own.`,
      `Catch-all (\`[...slug]\`) and optional catch-all (\`[[...slug]]\`) route segments match the URLs they serve, so fetches to them no longer trigger ${rule("API_ROUTE_001")}.`,
      "Recognizes Pages Router API routes in `pages/api` and `src/pages/api`.",
      `${rule("EXPORT_BREAKAGE_001")} follows removed exports through \`export *\` barrel files to the files that import them by name.`,
      "A removed default export is not reported through `export *`, which never forwards `default`. A barrel that also re-exports a local file that can’t be resolved puts the import under Unknown instead of reporting a break.",
      "The GitHub Action runs 0.3.1 by default.",
    ],
  },
  {
    version: "0.3.0",
    date: "2026-12-12",
    summary: "The first release with outside contributions.",
    contributors: ["Numxhaux", "oladosuabayomi"],
    link: npm("0.3.0"),
    notes: [
      "Recognizes `.mts` and `.cts` files as TypeScript source, and `.test` or `.spec` files with those extensions as tests.",
      "Detects environment variables read through `Bun.env` and `Deno.env.get()`.",
      "Finds the example environment file without a flag: the first of `.env.example`, `.env.sample`, `.env.template`, `.env.local.example`, and `.env.defaults` at the repository root.",
      "Documents each rule ID in the CLI README, with its trigger, severity, and an example.",
      "The GitHub Action runs 0.3.0 by default.",
    ],
  },
  {
    version: "0.2.0",
    date: "2026-12-10",
    summary: "First public release.",
    link: npm("0.2.0"),
    notes: [
      "Reads imports and exports with the TypeScript compiler instead of pattern matching.",
      "Resolves import paths through `tsconfig.json` and `jsconfig.json`.",
      "Reports only the exports whose behavior changed. Formatting and comment edits no longer count as changes.",
      "Adds CI output formats and a GitHub Action that posts a summary on each pull request.",
    ],
  },
  { version: "0.1.0", date: "2026-10", summary: "An early preview, since withdrawn from npm.", notes: [] },
];

export function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-GB", { day: date.length > 7 ? "numeric" : undefined, month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(date));
}
