"use client";

import { useEffect } from "react";
import { NextSteps } from "@/components/next-steps";
import { PageHero, PageShell } from "@/components/page-kit";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  // Lets someone reporting the problem point at the matching server log.
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <PageShell>
      <title>Something went wrong | NodeDots</title>
      <PageHero title="This page didn’t load" lead="Something went wrong on our side. Try again; it may have been a one-off.">
        <div className="cx-actions"><button type="button" className="cx-button" onClick={retry}>Try again</button></div>
        {digest && <p className="cx-fine">If it keeps happening, <a className="cx-link" href="/contact">contact us</a> and include this code: <code>{digest}</code></p>}
      </PageHero>
      <NextSteps />
    </PageShell>
  );
}
