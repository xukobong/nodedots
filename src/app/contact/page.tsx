import { PageHero, PageShell } from "@/components/page-kit";
import { githubProject, navActions } from "@/config/nav";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata("/contact", "Contact NodeDots", "Report a bug, ask a question, or share what your pull request missed.");

export default function ContactPage() {
  return (
    <PageShell>
      <PageHero title="Contact" lead="Questions, feedback, or a story about something a change missed? Here is where to find us." />
      <div className="cx-split cx-contact">
        <div>
          <h2>Bugs and feature requests</h2>
          <p>Open an issue on GitHub. If you can, include the command you ran and what it printed.</p>
          <a className="cx-button" href={`${githubProject.href}/issues`} target="_blank" rel="noopener noreferrer">Open an issue</a>
        </div>
        <div>
          <h2>Everything else</h2>
          <p>Follow and message NodeDots on X at @nodedots, or follow the company page on LinkedIn.</p>
          <div className="cx-contact-links">
            <a className="cx-link" href={navActions.social.href} target="_blank" rel="noopener noreferrer">{navActions.social.label}</a>
            <a className="cx-link" href={navActions.linkedin.href} target="_blank" rel="noopener noreferrer">{navActions.linkedin.label}</a>
          </div>
        </div>
      </div>
      <p className="cx-note cx-contact-note">There is no support email yet. To report a vulnerability privately, follow the <a href="/security">security guidance</a>.</p>
    </PageShell>
  );
}
