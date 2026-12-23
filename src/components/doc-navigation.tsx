"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { hostedGuides, liveGuides, rulesPage, searchDocs, type Guide } from "@/content/docs";

export function DocNavigation() {
  const path = usePathname();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const results = searchDocs(query);
  const searching = query.trim() !== "";
  const current = (href: string) => (path === href ? "page" as const : undefined);
  const guideLink = (guide: Guide) => <a key={guide.slug} href={`/doc/${guide.slug}`} aria-current={current(`/doc/${guide.slug}`)}>{guide.title}</a>;

  return (
    <aside className="doc-sidebar" aria-label="Documentation">
      <div className="doc-sidebar-head">
        <a className="doc-home" aria-current={current("/doc")} href="/doc">Docs</a>
        <button type="button" className="doc-menu-toggle" aria-expanded={open} aria-controls="doc-menu" onClick={() => setOpen(!open)}>
          {open ? "Close" : "Search and browse"}
        </button>
      </div>
      <div id="doc-menu" className="doc-menu" data-open={open}>
        <label className="doc-search">Search docs
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Finding, option, or topic" />
        </label>
        {/* Always mounted, so screen readers hear the count change. */}
        <p className="doc-search-status" role="status">
          {searching && (results.length ? `${results.length} ${results.length === 1 ? "result" : "results"}` : "No results. Try part of the finding’s text, or an option such as --fail-on.")}
        </p>
        {searching ? (
          <nav className="doc-results" aria-label="Search results">
            {results.map(result => <a key={result.href} href={result.href} onClick={() => setOpen(false)}>{result.title}<small>{result.context}</small></a>)}
          </nav>
        ) : (
          <nav aria-label="Guides">
            {liveGuides.map(guideLink)}
            <a href={rulesPage.href} aria-current={current(rulesPage.href)}>{rulesPage.title}</a>
            <details className="doc-hosted" open={hostedGuides.some(guide => path === `/doc/${guide.slug}`)}>
              <summary>Hosted NodeDots <small>Early access</small></summary>
              {hostedGuides.map(guideLink)}
            </details>
          </nav>
        )}
        <a className="doc-help" href="/legal">Legal and data handling</a>
      </div>
    </aside>
  );
}
