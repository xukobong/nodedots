import { CtaBand, PageHero, PageShell, Status } from "@/components/page-kit";
import { InstallCommand } from "@/components/install-command";
import { pricingItem } from "@/config/nav";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata("/pricing", "NodeDots Pricing", pricingItem.description);

export default function PricingPage() {
  return (
    <PageShell>
      <PageHero title="Pricing" lead="Tracing a change on your own machine or in your CI is free. Pricing for hosted reports is to be announced." />
      <div className="cx-plans">
        <section className="cx-plan" aria-labelledby="plan-free">
          <Status kind="live" />
          <h2 id="plan-free">CLI and GitHub Action</h2>
          <p className="cx-plan-price">Free<small>open source, Apache 2.0</small></p>
          <p>Everything you need to trace a change before you push or merge.</p>
          <ul>
            <li>Unlimited checks, public or private repositories</li>
            <li>Runs locally or on your CI runner; nothing is uploaded</li>
            <li>Text, JSON, Markdown, and GitHub annotation output</li>
            <li>Optional gate: fail the check at a severity you choose</li>
          </ul>
          <div className="cx-plan-foot"><InstallCommand command="npx nodedots check" /></div>
        </section>
        <section className="cx-plan" aria-labelledby="plan-hosted">
          <Status kind="early" />
          <h2 id="plan-hosted">Hosted NodeDots</h2>
          <p className="cx-plan-price cx-plan-tba">Price to be announced</p>
          <p>Reports on every pull request, with nothing to set up in CI.</p>
          <ul>
            <li>Pull request impact reports with a map of what the change reaches</li>
            <li>AI change verification</li>
            <li>Automatic reviews on new commits</li>
          </ul>
          <div className="cx-plan-foot"><a className="cx-button" href="/waitlist">Join early access</a></div>
        </section>
      </div>
      <CtaBand title="Start free, on your next change">
        <InstallCommand command="npx nodedots check" />
        <a className="cx-link ex-cta-link" href="/example">See an example report</a>
      </CtaBand>
    </PageShell>
  );
}
