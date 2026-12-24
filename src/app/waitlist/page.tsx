import { AvailabilityList, PageHero, PageShell, Section } from "@/components/page-kit";
import { FindingList } from "@/components/finding-list";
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
          title="Get pull request reports first"
          lead="Hosted NodeDots runs the trace on every pull request and posts what the change reaches, with the evidence. Join early access and we'll email you once, when it opens."
        >
          <div className="cx-signup wl-signup" id="join"><WaitlistForm idPrefix="early-access" /></div>
        </PageHero>
        <Section id="preview" title="What you'd see on a pull request" lead="Each finding on the pull request itself, with the line it rests on. These come from our example change; the hosted design may look different.">
          <div className="cx-preview">
            <FindingList label="Preview of findings on a pull request" />
            <p>A two-file sign-in change that breaks checkout, a page outside the diff. The free CLI already finds this. Hosted NodeDots brings it to every pull request, with nothing to set up in CI. <a className="cx-link" href="/example">Read the full example</a></p>
          </div>
        </Section>
        <Section id="included" title="What's in early access">
          <AvailabilityList showStatus={false} items={earlyAccess} />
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
              <a className="cx-link" href="/doc/github-action">Set up the Action</a>
            </div>
          </div>
        </Section>
      </PageShell>
    </>
  );
}
