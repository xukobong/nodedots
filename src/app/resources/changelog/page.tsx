import { PageHero, PageShell } from "@/components/page-kit";
import { pageMetadata, socialImages } from "@/lib/site-metadata";

export const metadata = pageMetadata("/resources/changelog", "NodeDots Changelog", "Release notes for the NodeDots CLI and GitHub Action.", socialImages.cli.url);

const releases = [
  {
    version: "0.2.0",
    date: "10 December 2026",
    summary: "First public release.",
    notes: [
      "Reads imports and exports with the TypeScript compiler instead of pattern matching.",
      "Resolves import paths through tsconfig.json and jsconfig.json.",
      "Reports only the exports whose behavior changed. Formatting and comment edits no longer count as changes.",
      "Adds CI output formats and a GitHub Action that posts a summary on each pull request.",
    ],
  },
  { version: "0.1.0", date: "October 2026", summary: "An early preview, withdrawn from npm. 0.2.0 is the first public release.", notes: [] },
];

export default function ChangelogPage() {
  return (
    <PageShell>
      <PageHero title="Changelog" lead="Release notes for the nodedots CLI and the GitHub Action." />
      <ol className="cx-releases">
        {releases.map(release => (
          <li key={release.version}>
            <div className="cx-release-meta"><h2>{release.version}</h2><time>{release.date}</time></div>
            <div>
              <p className="cx-release-summary">{release.summary}</p>
              {release.notes.length > 0 && <ul>{release.notes.map(note => <li key={note}>{note}</li>)}</ul>}
            </div>
          </li>
        ))}
      </ol>
    </PageShell>
  );
}
