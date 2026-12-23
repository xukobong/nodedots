import type { PlannedPage } from "@/content/roadmap";
import { PageHero, PageShell, Section } from "./page-kit";
import { WaitlistForm } from "./waitlist-form";
import { InstallCommand } from "./install-command";

/** Page for a planned feature. */
export function ComingSoon({ page }: { page: PlannedPage }) {
  return (
    <PageShell>
      <PageHero status="planned" title={page.name} lead={page.text}>
        <p className="cx-note">This is a plan, not something you can use yet. Leave your email to hear when it moves forward.</p>
        <div className="cx-signup wl-signup"><WaitlistForm idPrefix={page.id} /></div>
      </PageHero>
      <Section id="today" status="live" title="What you can use today" lead="The Pre-flight CLI and the GitHub Action trace a change through the code, configuration, and tests it touches.">
        <div className="cx-actions"><InstallCommand command="npx nodedots check" /><a className="cx-link" href="/vision">See the roadmap</a></div>
      </Section>
    </PageShell>
  );
}
