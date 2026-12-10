import { guides } from "@/content/docs";
import { Status } from "@/components/page-kit";
import { InstallCommand } from "@/components/install-command";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata("/doc", "NodeDots Docs", "Run the Pre-flight CLI, add the GitHub Action, and read guides for hosted NodeDots in early access.");

const live = guides.filter(g => g.status === "live");
const early = guides.filter(g => g.status === "early");

export default function Docs() {
  return (
    <>
      <h1>Docs</h1>
      <p className="doc-lead">Start with the CLI: one command traces your current change. Then run the same check on every pull request with the GitHub Action.</p>
      <div className="doc-start"><InstallCommand command="npx nodedots check" /></div>
      <section className="doc-group" aria-labelledby="docs-live">
        <div className="doc-group-head"><h2 id="docs-live">Use NodeDots today</h2><Status kind="live" /></div>
        <div className="doc-list">{live.map(g => <a className="doc-row" key={g.slug} href={`/doc/${g.slug}`}><small>{g.category}</small><strong>{g.title}</strong><span>{g.description}</span></a>)}</div>
      </section>
      <section className="doc-group" aria-labelledby="docs-early">
        <div className="doc-group-head"><h2 id="docs-early">Hosted NodeDots</h2><Status kind="early" /></div>
        <p className="doc-group-lead">These guides describe hosted pull request reports, which are in early access. <a href="/waitlist">Join early access</a> to try them.</p>
        <div className="doc-list">{early.map(g => <a className="doc-row" key={g.slug} href={`/doc/${g.slug}`}><small>{g.category}</small><strong>{g.title}</strong><span>{g.description}</span></a>)}</div>
      </section>
      <p className="doc-note">NodeDots is advisory static analysis. Keep your tests and human review; it shows them where to look.</p>
    </>
  );
}
