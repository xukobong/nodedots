import { CliOutput } from "@/components/cli-output";
import { InstallCommand } from "@/components/install-command";
import { CtaBand, PageHero, PageShell, Section } from "@/components/page-kit";
import { SiteStructuredData } from "@/components/site-structured-data";
import { exampleFiles, exampleFindings, exampleOutput, exampleReport } from "@/content/example";
import { lineDiff } from "@/lib/line-diff";
import { pageMetadata, socialImages } from "@/lib/site-metadata";

const description = "A small sign-in change, checked by the NodeDots CLI: what it changed, what it breaks, and the line behind every finding.";
export const metadata = pageMetadata("/example", "Example Report | NodeDots", description, socialImages.cli.url);

const changedFiles = exampleFiles.filter(file => file.base !== file.head);
const reach = [
  { path: "src/lib/auth.ts", tag: "Changed", text: "getUser is now getSession." },
  { path: "src/billing/lookup.ts", tag: "Not in the change", text: "Still imports getUser, which is gone." },
  { path: "src/app/checkout/page.tsx", tag: "Not in the change", text: "Gets its customer from that file, so checkout breaks too." },
];

/** The source line a piece of evidence points at. */
function sourceLine(path: string, line: number, baseSide = false) {
  const file = exampleFiles.find(entry => entry.path === path);
  return (baseSide ? file?.base : file?.head)?.split("\n")[line - 1]?.trim();
}

export default function ExamplePage() {
  return (
    <PageShell>
      <SiteStructuredData path="/example" title="Example Report" description={description} image={socialImages.cli.url} breadcrumbs={[{ name: "Example report", path: "/example" }]} />
      <PageHero title="A two-file change that breaks checkout" lead="Someone renames a function in the sign-in code and updates the login page. The change looks finished. This is what the CLI reports before it’s pushed.">
        <p className="cx-fine">Real output from <code>npx nodedots check --staged</code> on a small sample project.</p>
      </PageHero>

      <Section id="change" title="The change" lead="A new session provider: getUser becomes getSession, and it reads a different secret.">
        <div className="ex-diffs">
          {changedFiles.map(file => (
            <figure className="ex-diff" key={file.path}>
              <figcaption>{file.path}</figcaption>
              {/* Focusable so keyboard users can scroll long lines. */}
              {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
              <pre tabIndex={0} role="group" aria-label={`Changes to ${file.path}`}><code>
                {lineDiff(file.base ?? "", file.head).map((line, index) => (
                  <span key={index} className={`ex-line ex-${line.kind}`}>{{ same: "  ", add: "+ ", remove: "- " }[line.kind]}{line.text}{"\n"}</span>
                ))}
              </code></pre>
            </figure>
          ))}
        </div>
      </Section>

      <Section id="reach" title="Where it leads" lead="NodeDots follows the imports outward from the changed code, past the files in the diff.">
        <ol className="ex-reach">
          {reach.map((step, index) => (
            <li key={step.path} className={index ? "ex-reach-hit" : ""}>
              <code>{step.path}</code><span>{step.tag}</span><p>{step.text}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="findings" title={`${exampleFindings.length} findings`} lead="Each one names the line it rests on and what to do next.">
        <ul className="ex-findings">
          {exampleFindings.map(finding => (
            <li key={finding.fingerprint}>
              <span className={`cx-sev cx-sev-${finding.severity}`}>{finding.severity}</span>
              <div>
                <h3>{finding.title}</h3>
                <p>{finding.explanation}</p>
                <ul className="ex-evidence">
                  {finding.evidence.map(item => (
                    <li key={`${item.path}:${item.startLine}`}>
                      <span>{item.path}:{item.startLine}{item.baseSide && " (before the change)"}</span>
                      <code>{sourceLine(item.path, item.startLine, item.baseSide)}</code>
                      <span>{item.note}</span>
                    </li>
                  ))}
                </ul>
                <p><strong>Next:</strong> {finding.nextStep}</p>
                <a className="cx-link" href={`/doc/rules#${finding.ruleId}`}>About this rule<span className="sr-only">: {finding.title}</span></a>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="unknown" title="What it couldn’t check" lead="Anything NodeDots can’t verify is listed instead of guessed at.">
        {exampleReport.unknown.map(item => <p className="ex-unknown" key={item.detail}>{item.detail}</p>)}
      </Section>

      <Section id="output" title="In your terminal" lead="The same report, as the CLI prints it. By default it advises and doesn’t block; you choose the severity that fails a check.">
        <CliOutput label="Full output of npx nodedots check --staged" lines={["$ npx nodedots check --staged", "", ...exampleOutput]} />
      </Section>

      <CtaBand title="Try it on your next change">
        <InstallCommand command="npx nodedots check" />
        <a className="cx-link ex-cta-link" href="/doc/pre-flight-cli">Read the CLI guide</a>
      </CtaBand>
    </PageShell>
  );
}
