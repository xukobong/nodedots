import { Header } from "./navigation/header";
import { Footer } from "./navigation/footer";
import { InstallCommand } from "./install-command";
import { AvailabilityList } from "./page-kit";
import { CliOutput } from "./cli-output";
import { exampleFindings, exampleOutput } from "@/content/example";
import { upcoming } from "@/content/roadmap";
import { marketingFaq } from "@/lib/marketing-faq";
import { clarityHeadlineLines, clarityDescription } from "@/lib/marketing-copy";

/* Hero visual: a field of dots. One changed node, and the lines it traces to
   the parts of the codebase that move with it. It shows the change on /example.
   Coordinates sit on a 40-unit grid. */
const cols = 16;
const rows = 11;
const origin = { x: 100, y: 220 };
type Trace = { x: number; y: number; label: string; note: string; state: "conflicting" | "missing" | "confirmed" | "action"; d: string };
const traces: Trace[] = [
  { x: 340, y: 60, label: "billing/lookup.ts", note: "Still imports getUser", state: "conflicting", d: "M100 220 C 220 220, 220 60, 340 60" },
  { x: 380, y: 180, label: "login/page.tsx", note: "Uses getSession", state: "confirmed", d: "M100 220 C 240 220, 260 180, 380 180" },
  { x: 380, y: 300, label: ".env.example", note: "Missing the new key", state: "missing", d: "M100 220 C 220 220, 260 300, 380 300" },
  { x: 300, y: 420, label: "auth.ts tests", note: "None found", state: "action", d: "M100 220 C 180 220, 200 420, 300 420" },
];
const traced = new Set(traces.map(t => `${t.x},${t.y}`).concat(`${origin.x},${origin.y}`));

function DotField() {
  const dots = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = 20 + c * 40, y = 20 + r * 40;
    if (!traced.has(`${x},${y}`)) dots.push(<circle key={`${x}-${y}`} cx={x} cy={y} r="2.25" className="cx-dot" />);
  }
  return (
    <figure className="cx-field" aria-label="Illustration: a change to lib/auth.ts traced to a billing file, the login page, the example environment file, and its tests">
      <svg viewBox="0 0 640 440" role="img" aria-hidden="true">
        <g>{dots}</g>
        {traces.map((t, i) => <path key={t.label} d={t.d} pathLength={1} className={`cx-line cx-${t.state}`} style={{ animationDelay: `${0.35 + i * 0.18}s` }} />)}
        {traces.map((t, i) => (
          <g key={t.label} className={`cx-target cx-${t.state}`} style={{ animationDelay: `${0.95 + i * 0.18}s` }}>
            <circle cx={t.x} cy={t.y} r="7" />
          </g>
        ))}
        <circle cx={origin.x} cy={origin.y} r="11" className="cx-origin" />
      </svg>
      <div className="cx-origin-label" style={{ left: `${(origin.x / 640) * 100}%`, top: `${(origin.y / 440) * 100}%` }}>
        <span>Changed</span><code>lib/auth.ts</code>
      </div>
      {traces.map((t, i) => (
        <div key={t.label} className={`cx-label cx-${t.state}`} style={{ left: `${(t.x / 640) * 100}%`, top: `${(t.y / 440) * 100}%`, animationDelay: `${1.05 + i * 0.18}s` }}>
          <code>{t.label}</code><span>{t.note}</span>
        </div>
      ))}
    </figure>
  );
}

// The summary and the first finding; the full output is on /example.
const outputExcerpt = ["$ npx nodedots check --staged", "", ...exampleOutput.slice(0, exampleOutput.indexOf("", exampleOutput.indexOf("") + 1))];

const actionYaml = `- uses: actions/checkout@v6
  with: { fetch-depth: 0 }
- uses: xukobong/nodedots@v0
  with:
    fail-on: high`;

export function ConnectLanding() {
  return (
    <div className="cx-page">
      <Header />
      <main id="main">
        <section className="cx-hero" aria-labelledby="hero-title">
          <div className="cx-hero-copy">
            <h1 id="hero-title"><span className="cx-nowrap">{clarityHeadlineLines[0]}</span> <span className="cx-nowrap">{clarityHeadlineLines[1]}</span></h1>
            <p className="cx-lead">{clarityDescription}</p>
            <div className="cx-actions">
              <InstallCommand command="npx nodedots check" />
              <a className="cx-link" href="/example">See an example report</a>
            </div>
            <p className="cx-fine">Free and open source. Runs on your machine, and your code stays there. Needs Node.js 22 or later.</p>
          </div>
          <DotField />
        </section>

        <section className="cx-section" id="available" aria-labelledby="cx-now">
          <header className="cx-section-head">
            <span className="cx-status cx-status-live">Available now</span>
            <h2 id="cx-now">Trace a change from your terminal or your CI</h2>
            <p>Two ways to use NodeDots today. No account, no upload: the analysis runs where your code already is.</p>
          </header>

          <div className="cx-feature">
            <div className="cx-feature-copy">
              <h3>Pre-flight CLI</h3>
              <p>Check staged files, your working tree, or any two commits before you push. NodeDots reads the change with the TypeScript compiler, follows imports through your path aliases, and reports only what changed behavior.</p>
              <ul>
                <li>Each finding cites the file and line it rests on.</li>
                <li>What it can&apos;t verify, it lists as unknown.</li>
                <li>Text, JSON, Markdown, or GitHub annotations.</li>
              </ul>
              <a className="cx-link" href="/doc/pre-flight-cli">Read the CLI guide</a>
            </div>
            <div className="cx-output">
              <CliOutput label="Start of the output of npx nodedots check --staged" lines={outputExcerpt} />
              <p>The first of {exampleFindings.length} findings. <a className="cx-link" href="/example">Read the full example</a></p>
            </div>
          </div>

          <div className="cx-feature cx-feature-flip">
            <div className="cx-feature-copy">
              <h3>GitHub Action</h3>
              <p>Run the same check on every pull request. Findings appear as annotations on the changed lines and as a summary on the run. Keep it advisory, or fail the check at the severity you choose.</p>
              <a className="cx-link" href="/doc/github-action">Set up the Action</a>
            </div>
            <div className="cx-ci">
              {/* Focusable so keyboard users can scroll long lines. */}
              {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
              <pre className="cx-yaml" tabIndex={0} role="group" aria-label="Workflow step"><code>{actionYaml}</code></pre>
              <div className="cx-check" role="group" aria-label="Example pull request check">
                <div className="cx-check-row cx-check-head"><span className="cx-check-icon cx-action" aria-hidden="true" />NodeDots Pre-flight<small>{exampleFindings.length} findings</small></div>
                {exampleFindings.map(finding => (
                  <div className="cx-check-row" key={finding.fingerprint}><span className={`cx-sev cx-sev-${finding.severity}`}>{finding.severity}</span><span>{finding.title}<code>{finding.evidence[0].path}:{finding.evidence[0].startLine}</code></span></div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="cx-section cx-how" id="how-it-works" aria-labelledby="cx-how">
          <header className="cx-section-head">
            <h2 id="cx-how">How NodeDots connects a change</h2>
          </header>
          <ol className="cx-steps">
            <li><h3>Read what changed</h3><p>It parses both versions of each file and compares the exports. Reformatting and comments don&apos;t count; changed behavior does.</p></li>
            <li><h3>Follow it outward</h3><p>It walks every import, alias, environment variable, and test that reaches the changed code.</p></li>
            <li><h3>Act on evidence</h3><p>You get findings tied to lines of code, a clear next step, and an honest list of what it couldn&apos;t check.</p></li>
          </ol>
        </section>

        <section className="cx-section" id="roadmap" aria-labelledby="cx-next">
          <header className="cx-section-head">
            <h2 id="cx-next">Where NodeDots goes next</h2>
            <p>The same trace, carried into review, automation, and the long memory of a codebase.</p>
          </header>
          <AvailabilityList items={upcoming} />
          <p className="cx-more"><a className="cx-link" href="/vision">See the roadmap</a><a className="cx-link" href="/waitlist">Join early access</a></p>
        </section>

        <section className="cx-section" id="faq" aria-labelledby="cx-faq">
          <header className="cx-section-head"><h2 id="cx-faq">Questions</h2></header>
          <div className="cx-faq">
            {marketingFaq.map(([question, answer]) => (
              <details key={question}><summary>{question}</summary><p>{answer}</p></details>
            ))}
          </div>
        </section>

        <section className="cx-final" aria-labelledby="cx-final">
          <h2 id="cx-final">See where your next change leads</h2>
          <InstallCommand command="npx nodedots check" />
        </section>
      </main>
      <Footer />
    </div>
  );
}
