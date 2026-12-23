import { notFound } from "next/navigation";
import { CodeBlock } from "@/components/code-block";
import { DocContents, DocTable, DocText } from "@/components/doc-content";
import { Status } from "@/components/page-kit";
import { SiteStructuredData } from "@/components/site-structured-data";
import { guides, hostedGuides, liveGuides, rulesPage } from "@/content/docs";
import { pageMetadata, socialImages } from "@/lib/site-metadata";

type Params = { params: Promise<{ slug: string }> };

const guideImage = (slug: string) => slug === "pre-flight-cli" || slug === "cli-reference" ? socialImages.cli.url : slug === "github-action" ? socialImages.action.url : undefined;

export function generateStaticParams() { return guides.map(guide => ({ slug: guide.slug })); }

async function findGuide(params: Params["params"]) {
  const { slug } = await params;
  const guide = guides.find(entry => entry.slug === slug);
  if (!guide) notFound();
  return guide;
}

export async function generateMetadata({ params }: Params) {
  const guide = await findGuide(params);
  const prefix = guide.status === "live" && guide.slug !== "cli-reference" ? `${guide.category}: ` : "";
  return pageMetadata(`/doc/${guide.slug}`, `${prefix}${guide.title} | NodeDots Docs`, guide.description, guideImage(guide.slug));
}

export default async function GuidePage({ params }: Params) {
  const guide = await findGuide(params);
  // Previous and next stay within what the reader can use: live or hosted.
  const pages = (guide.status === "live" ? liveGuides : hostedGuides).map(entry => ({ href: `/doc/${entry.slug}`, title: entry.title }));
  if (guide.status === "live") pages.push(rulesPage);
  const index = pages.findIndex(page => page.href === `/doc/${guide.slug}`);
  const previous = pages[index - 1];
  const next = pages[index + 1];

  return (
    <>
      <SiteStructuredData path={`/doc/${guide.slug}`} title={guide.title} description={guide.description} image={guideImage(guide.slug)} article breadcrumbs={[{ name: "Docs", path: "/doc" }, { name: guide.title, path: `/doc/${guide.slug}` }]} />
      <article className="doc-article">
        <header className="doc-article-head">
          <div className="doc-meta"><span className="doc-eyebrow">{guide.category}</span><Status kind={guide.status} /></div>
          <h1>{guide.title}</h1>
          <p className="doc-lead">{guide.description}</p>
          {guide.status === "early" && <p className="doc-early">This guide describes hosted NodeDots, which is in early access. <a href="/waitlist">Join early access</a> to try it.</p>}
        </header>
        <DocContents items={guide.sections} />
        <div className="doc-article-body">
          {guide.sections.map(section => (
            <section key={section.id} id={section.id}>
              <h2>{section.title}</h2>
              {section.paragraphs.map(text => <p key={text}><DocText>{text}</DocText></p>)}
              {section.table && <DocTable label={section.title} {...section.table} />}
              {section.commands?.map(command => <CodeBlock key={command} code={command} className="doc-command" label="Terminal" />)}
              {section.code && <CodeBlock code={section.code.code} className={section.code.label === "Output" ? "doc-command doc-output" : "doc-command"} label={section.code.label} />}
              {section.steps && <ol>{section.steps.map(step => <li key={step}><DocText>{step}</DocText></li>)}</ol>}
            </section>
          ))}
          <nav className="doc-next" aria-label="More guides">
            {previous && <a href={previous.href}><small>Previous</small>{previous.title}</a>}
            {next && <a className="doc-next-forward" href={next.href}><small>Next</small>{next.title}</a>}
          </nav>
          <p className="doc-stuck">Something unclear or wrong? <a href="/contact">Get help</a>{guide.status === "live" && <> or <a href="https://github.com/xukobong/nodedots/issues">open an issue</a></>}.</p>
        </div>
      </article>
    </>
  );
}
