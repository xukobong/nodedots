import type { NavItem } from "@/config/nav";
import { PageHero, PageShell, Section } from "./page-kit";
import { WaitlistForm } from "./waitlist-form";
import { InstallCommand } from "./install-command";

/** Stub page for a planned or to-be-announced item. */
export function ComingSoon({ item }: { item: NavItem }) {
  const planned = item.status === "planned";
  return (
    <PageShell>
      <PageHero status={planned ? "planned" : "tba"} title={item.label} lead={item.description}>
        <p className="cx-note">{planned ? "This is a planned direction, not a released feature. Join early access to hear when it moves forward." : "Details are to be announced. Join early access to hear first."}</p>
        <div className="cx-signup wl-signup"><WaitlistForm idPrefix={item.id} /></div>
      </PageHero>
      <Section id="today" status="live" title="What you can use today" lead="The Pre-flight CLI and the GitHub Action trace a change through the code, configuration, and tests it touches.">
        <div className="cx-actions"><InstallCommand command="npx nodedots check" /><a className="cx-link" href="/vision">See the roadmap</a></div>
      </Section>
    </PageShell>
  );
}
