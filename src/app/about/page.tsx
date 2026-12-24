import { CtaBand, PageHero, PageShell } from "@/components/page-kit";
import { InstallCommand } from "@/components/install-command";
import { pageMetadata } from "@/lib/site-metadata";
import { SiteStructuredData } from "@/components/site-structured-data";

export const metadata = pageMetadata("/about", "About NodeDots", "NodeDots helps you connect the dots before you act, starting with code: trace a change through everything it touches before you merge.");

export default function AboutPage() {
  return (
    <PageShell>
      <SiteStructuredData path="/about" title="About NodeDots" description="NodeDots helps you connect the dots before you act, starting with code: trace a change through everything it touches before you merge." breadcrumbs={[{ name: "About", path: "/about" }]} />
      <PageHero title="About NodeDots" lead="Most mistakes aren't in the change itself. They are in what the change forgot to reach." />
      <div className="cx-prose">
        <p>A pull request shows you the lines that changed. It doesn&apos;t show the billing file that still imports a function you renamed, the environment variable nobody added to the example file, or the code that lost its test. Those are the dots NodeDots connects. You can see all three in the <a href="/example">example report</a>.</p>
        <p>We start with code. The Pre-flight CLI and the GitHub Action read a change with the TypeScript compiler, follow it through imports, configuration, and tests, and report what has to move with it. Every finding points to a line of code, and anything NodeDots can&apos;t verify is listed as unknown rather than guessed.</p>
        <p>It is built for developers and small teams who ship quickly, including teams working with AI coding agents. It complements your tests, linters, and human review; it doesn&apos;t replace them.</p>
        <h2>What comes next</h2>
        <p>Hosted reports for every GitHub pull request are in early access. Further out, the same idea applies to other decisions: contracts, applications, research. You can follow all of it on the <a href="/vision">roadmap</a>.</p>
        <p>NodeDots is open source under the Apache 2.0 license. The code is on <a href="https://github.com/xukobong/nodedots">GitHub</a>.</p>
      </div>
      <CtaBand title="Try it on your next change">
        <InstallCommand command="npx nodedots check" />
      </CtaBand>
    </PageShell>
  );
}
