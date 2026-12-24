import type { ReactNode } from "react";
import { Header } from "@/components/navigation/header";
import { Footer } from "@/components/navigation/footer";
import { formatDate } from "@/content/changelog";
import { legalPages } from "@/content/legal";

export function LegalPage({ path, title, intro, children }: { path: string; title: string; intro: string; children: ReactNode }) {
  const updated = legalPages.find(page => page.href === path)?.updated;
  return (
    <div className="cx-page clarity-page cx-doc-page">
      <Header />
      <main id="main" className="legal-layout">
        <aside className="legal-nav">
          <a className="doc-home" href="/legal">Legal & trust</a>
          <nav aria-label="Legal documents">{legalPages.map(page => <a key={page.href} href={page.href} aria-current={path === page.href ? "page" : undefined}>{page.title}</a>)}</nav>
          <a className="doc-help" href="/doc/data-and-permissions">Data handling guide</a>
        </aside>
        <article className="doc-article legal-article">
          <h1>{title}</h1>
          <p className="doc-lead">{intro}</p>
          {updated && <p className="legal-updated">Last updated <time dateTime={updated}>{formatDate(updated)}</time></p>}
          {children}
          <div className="doc-actions">
            {path !== "/legal" && <a className="button button-secondary" href="/legal">All legal documents</a>}
            <a className="button button-secondary" href="/contact">Contact NodeDots</a>
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
}
