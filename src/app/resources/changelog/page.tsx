import { DocText } from "@/components/doc-content";
import { PageHero, PageShell } from "@/components/page-kit";
import { formatDate, releases } from "@/content/changelog";
import { pageMetadata, socialImages } from "@/lib/site-metadata";

export const metadata = pageMetadata("/resources/changelog", "NodeDots Changelog", "Release notes for the NodeDots CLI and GitHub Action.", socialImages.cli.url);

const people = new Intl.ListFormat("en", { type: "conjunction" });

function Contributors({ names }: { names: string[] }) {
  return <p className="cx-release-thanks">Thank you, {people.formatToParts(names).map((part, index) => part.type === "element" ? <a key={index} href={`https://github.com/${part.value}`}>{part.value}</a> : part.value)}.</p>;
}

export default function ChangelogPage() {
  return (
    <PageShell>
      <PageHero title="Changelog" lead="Release notes for the nodedots CLI and the GitHub Action. New versions come out monthly." />
      <ol className="cx-releases">
        {releases.map(release => (
          <li key={release.version} id={`v${release.version}`}>
            <div className="cx-release-meta">
              <h2><a href={`#v${release.version}`} aria-label={`Version ${release.version}, link to this release`}>{release.version}</a></h2>
              <time dateTime={release.date}>{formatDate(release.date)}</time>
              {release.link && <a className="cx-link" href={release.link.href} aria-label={`${release.link.label}, version ${release.version}`}>{release.link.label}</a>}
            </div>
            <div className="cx-release-body">
              <p className="cx-release-summary">{release.summary}</p>
              {release.contributors && <Contributors names={release.contributors} />}
              {release.notes.length > 0 && <ul>{release.notes.map(note => <li key={note}><DocText>{note}</DocText></li>)}</ul>}
            </div>
          </li>
        ))}
      </ol>
    </PageShell>
  );
}
