import { AvailabilityList, PageHero, PageShell, Section } from "@/components/page-kit";
import { WaitlistForm } from "@/components/waitlist-form";
import { InstallCommand } from "@/components/install-command";
import { SiteStructuredData } from "@/components/site-structured-data";
import { earlyAccess } from "@/content/roadmap";
import { pageMetadata } from "@/lib/site-metadata";

const title = "NodeDots Early Access";
const description = "Join early access for hosted NodeDots: impact reports on every GitHub pull request, AI change verification, and automatic reviews.";
export const metadata = pageMetadata("/waitlist", title, description);

export default function EarlyAccessPage() {
  return (
    <>
      <SiteStructuredData path="/waitlist" title={title} description={description} />
      <PageShell>
        <PageHero
          status="early"
          title="Get pull request reports first."
          lead="Hosted NodeDots runs the trace on every pull request and posts what the change reaches, with the evidence. Join early access and we'll email you once, when it opens."
        >
          <div className="cx-signup wl-signup" id="join"><WaitlistForm idPrefix="early-access" /></div>
        </PageHero>
        <Section id="included" title="What's in early access">
          <AvailabilityList items={earlyAccess} />
        </Section>
        <Section id="today" status="live" title="Don't want to wait?" lead="The trace behind the hosted reports is free to use today, in your terminal or your CI.">
          <div className="cx-split">
            <div>
              <h3>Pre-flight CLI</h3>
              <p>Check a change before you push. Runs on your machine; nothing is uploaded.</p>
              <InstallCommand command="npx nodedots check" />
            </div>
            <div>
              <h3>GitHub Action</h3>
              <p>Run the same check on every pull request, with annotations on the changed lines.</p>
              <a className="cx-link" href="https://github.com/xukobong/nodedots/blob/main/docs/github-action.md">Set up the Action</a>
            </div>
          </div>
        </Section>
      </PageShell>
    </>
  );
}
