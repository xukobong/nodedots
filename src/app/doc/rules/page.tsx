import { CodeBlock } from "@/components/code-block";
import { DocContents, DocText } from "@/components/doc-content";
import { Status } from "@/components/page-kit";
import { SiteStructuredData } from "@/components/site-structured-data";
import { rulesPage } from "@/content/docs";
import { rules } from "@/content/rules";
import { pageMetadata, socialImages } from "@/lib/site-metadata";

export const metadata = pageMetadata(rulesPage.href, "Rule reference | NodeDots Docs", rulesPage.description, socialImages.cli.url);

const list = (items: string[]) => items.map(item => <p key={item}><DocText>{item}</DocText></p>);

export default function RulesPage() {
  return (
    <>
      <SiteStructuredData path={rulesPage.href} title={rulesPage.title} description={rulesPage.description} image={socialImages.cli.url} article breadcrumbs={[{ name: "Docs", path: "/doc" }, { name: rulesPage.title, path: rulesPage.href }]} />
      <article className="doc-article doc-article-rules">
        <header className="doc-article-head">
          <div className="doc-meta"><span className="doc-eyebrow">{rulesPage.category}</span><Status kind="live" /></div>
          <h1>{rulesPage.title}</h1>
          <p className="doc-lead">{rulesPage.description} The CLI and the GitHub Action use the same {rules.length} rules.</p>
        </header>
        <DocContents items={[{ id: "find", title: "Find your finding" }, ...rules.map(rule => ({ id: rule.id, title: rule.name })), { id: "unknown", title: "Uncertain and Unknown" }]} />
        <div className="doc-article-body">
          <section id="find">
            <h2>Find your finding</h2>
            <p>Match the text NodeDots printed. Names and paths will be your own.</p>
            <ul className="rule-index">
              {rules.map(rule => (
                <li key={rule.id}>
                  <a href={`#${rule.id}`}>{rule.example.finding.title}</a>
                  <span className={`cx-sev cx-sev-${rule.example.finding.severity}`}>{rule.example.finding.severity}</span>
                  <code>{rule.id}</code>
                </li>
              ))}
            </ul>
          </section>
          {rules.map(rule => (
            <section key={rule.id} id={rule.id} className="rule">
              <h2>{rule.name}</h2>
              <p className="rule-meta"><code>{rule.id}</code><span>Severity: {rule.severity.toLowerCase()}</span></p>
              <p><DocText>{rule.summary}</DocText></p>
              <h3>When it appears</h3>
              {list(rule.trigger)}
              <h3>Example</h3>
              <CodeBlock code={rule.example.code} className="doc-command" label="Change" />
              <p className="rule-output"><span>NodeDots reports</span><code>{rule.example.finding.severity.toUpperCase()} · {rule.example.finding.state} · {rule.example.finding.title}</code></p>
              <h3>How to fix it</h3>
              {list(rule.fix)}
              <h3>When it can be wrong</h3>
              {list(rule.limits)}
            </section>
          ))}
          <section id="unknown">
            <h2>Uncertain and Unknown</h2>
            <p><strong>Unknown</strong> lines aren’t findings. They list what NodeDots couldn’t check, such as an import path built at runtime, so you know where to look yourself.</p>
            <p><strong>Uncertain</strong> findings are possibilities to verify. They never fail a check.</p>
            <p>There is no way to silence a single finding yet. If one is wrong for your repository, <a href="https://github.com/xukobong/nodedots/issues">open an issue</a> with the finding’s text; false positives are bugs we want to fix.</p>
          </section>
          <nav className="doc-next" aria-label="More guides"><a href="/doc/github-action"><small>Previous</small>Check every pull request</a></nav>
        </div>
      </article>
    </>
  );
}
