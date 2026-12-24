import { AvailabilityList, CtaBand, PageHero, PageShell, Section, Status } from "@/components/page-kit";
import { InstallCommand } from "@/components/install-command";
import { roadmap } from "@/content/roadmap";
import { directions } from "@/content/directions";
import { pageMetadata, socialImages } from "@/lib/site-metadata";
import { SiteStructuredData } from "@/components/site-structured-data";

export const metadata = pageMetadata("/vision", "NodeDots Roadmap", "What NodeDots offers today, what is in early access, what is planned, and where the idea goes beyond code.", socialImages.roadmap.url);

export default function RoadmapPage() {
  return (
    <PageShell>
      <SiteStructuredData path="/vision" title="NodeDots Roadmap" description="What NodeDots offers today, what is in early access, what is planned, and where the idea goes beyond code." image={socialImages.roadmap.url} breadcrumbs={[{ name: "Roadmap", path: "/vision" }]} />
      <PageHero
        title="Roadmap"
        lead="NodeDots starts with code: trace a change before you merge it. Here is what you can use today, what is in early access, and what comes after."
      />
      <Section id="now" title="Available now" lead="Free and open source. Both run where your code already is.">
        <AvailabilityList showStatus={false} items={roadmap.filter(item => item.status === "live")} />
      </Section>
      <Section id="early" title="In early access" lead="Hosted reports for GitHub pull requests. Join early access to try them first.">
        <AvailabilityList showStatus={false} items={roadmap.filter(item => item.status === "early")} />
        <a className="cx-button" href="/waitlist">Join early access</a>
      </Section>
      <Section id="planned" title="Planned" lead="Next for code, once pull request reports are open to everyone.">
        <AvailabilityList showStatus={false} items={roadmap.filter(item => item.status === "planned")} />
      </Section>
      <Section id="beyond" title="Beyond code" lead="The same question, asked before other decisions: what does this connect to, and what is missing? These are directions we are exploring, not products.">
        <ul className="cx-directions">
          {directions.map(direction => (
            <li key={direction.name}>
              <Status kind="exploring" />
              <h3>{direction.title}</h3>
              <p>{direction.description}</p>
              <small>{direction.example}</small>
            </li>
          ))}
        </ul>
      </Section>
      <CtaBand title="Start with your next change">
        <InstallCommand command="npx nodedots check" />
      </CtaBand>
    </PageShell>
  );
}
