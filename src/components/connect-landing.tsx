import { Header } from "./navigation/header";
import { Footer } from "./navigation/footer";
import { InstallCommand } from "./install-command";
import { marketingFaq } from "@/lib/marketing-faq";
import { clarityHeadlineLines, clarityDescription } from "@/lib/marketing-copy";

/* Hero visual: a field of dots. One changed node, and the lines it traces to
   the parts of the codebase that move with it. Coordinates sit on a 40-unit grid. */
const cols = 16;
const rows = 11;
const origin = { x: 180, y: 220 };
type Trace = { x: number; y: number; label: string; note: string; state: "conflicting" | "missing" | "confirmed" | "action"; d: string };
const traces: Trace[] = [
  { x: 460, y: 60, label: "billing/lookup.ts", note: "Still reads session.uid", state: "conflicting", d: "M180 220 C 300 220, 330 60, 460 60" },
  { x: 500, y: 180, label: "login/page.ts", note: "Uses the new session", state: "confirmed", d: "M180 220 C 320 220, 360 180, 500 180" },
  { x: 460, y: 300, label: ".env.example", note: "CLERK_SECRET_KEY not listed", state: "missing", d: "M180 220 C 300 220, 340 300, 460 300" },
  { x: 380, y: 380, label: "auth.test.ts", note: "Tests the old session shape", state: "action", d: "M180 220 C 260 220, 280 380, 380 380" },
];
const traced = new Set(traces.map(t => `${t.x},${t.y}`).concat(`${origin.x},${origin.y}`));

function DotField() {
  const dots = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = 20 + c * 40, y = 20 + r * 40;
    if (!traced.has(`${x},${y}`)) dots.push(<circle key={`${x}-${y}`} cx={x} cy={y} r="2.25" className="cx-dot" />);
  }
  return (
    <figure className="cx-field" aria-label="Illustration: a change to lib/auth.ts traced to four connected files">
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

const cliOutput = `$ npx nodedots check --staged

NodeDots Pre-flight · staged
1 selected change · 5 files examined · full coverage

HIGH · ACTION_REQUIRED · Auth boundary changed: src/lib/auth.ts
  src/lib/auth.ts:1 · File-level change in a modified auth-boundary file.
  Next: Review session handling, access checks, and provider behavior.

MEDIUM · MISSING · CLERK_SECRET_KEY is referenced but not documented
  src/lib/auth.ts:2 · Environment reference introduced by this change.
  .env.example:1 · Checked the full inventory; no match.
  Next: Add CLERK_SECRET_KEY to .env.example before merging.

Unknown: CLERK_SECRET_KEY has no verifiable handler in scope.

Policy: fail-on none · exit 0
Advisory static analysis. Source stays local.`;

const actionYaml = `- uses: actions/checkout@v6
  with: { fetch-depth: 0 }
- uses: xukobong/nodedots@main
  with:
    fail-on: high`;

const next = [
  { status: "Early access", name: "Pull request impact reports", text: "The same trace, posted on every pull request, with a map of what the change reaches." },
  { status: "Early access", name: "AI change verification", text: "Check what a coding agent changed against everything that depends on it." },
  { status: "Early access", name: "Automatic reviews", text: "A fresh report on each new commit, delivered as an advisory GitHub review." },
  { status: "Planned", name: "Software memory", text: "Why a file exists, and what has always changed with it." },
  { status: "Planned", name: "Architecture drift", text: "Notice when a change pulls away from the structure you intended." },
];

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
              <a className="cx-link" href="/doc/pre-flight-cli">Read the CLI guide</a>
            </div>
            <p className="cx-fine">Free and open source. Runs on your machine. Node.js 22+, TypeScript and JavaScript.</p>
          </div>
          <DotField />
        </section>

        <section className="cx-section" id="available" aria-labelledby="cx-now">
          <header className="cx-section-head">
            <span className="cx-status cx-status-live">Available now</span>
            <h2 id="cx-now">Trace a change from your terminal or your CI.</h2>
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
            </div>
            <pre className="cx-terminal" aria-label="Example output of npx nodedots check"><code>{cliOutput}</code></pre>
          </div>

          <div className="cx-feature cx-feature-flip">
            <div className="cx-feature-copy">
              <h3>GitHub Action</h3>
              <p>Run the same check on every pull request. Findings appear as annotations on the changed lines and as a summary on the run. Keep it advisory, or fail the check at the severity you choose.</p>
              <a className="cx-link" href="https://github.com/xukobong/nodedots/blob/main/docs/github-action.md">Set up the Action</a>
            </div>
            <div className="cx-ci">
              <pre className="cx-yaml" aria-label="Workflow step"><code>{actionYaml}</code></pre>
              <div className="cx-check" aria-label="Example pull request check">
                <div className="cx-check-row cx-check-head"><span className="cx-check-icon cx-action" aria-hidden="true" />NodeDots Pre-flight<small>2 findings · full coverage</small></div>
                <div className="cx-check-row"><span className="cx-sev cx-sev-high">High</span>Auth boundary changed<code>src/lib/auth.ts:1</code></div>
                <div className="cx-check-row"><span className="cx-sev cx-sev-medium">Medium</span>CLERK_SECRET_KEY not in .env.example<code>src/lib/auth.ts:2</code></div>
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
          <ul className="cx-roadmap">
            {next.map(item => (
              <li key={item.name}>
                <span className={`cx-status ${item.status === "Planned" ? "cx-status-planned" : "cx-status-early"}`}>{item.status}</span>
                <h3>{item.name}</h3>
                <p>{item.text}</p>
              </li>
            ))}
          </ul>
          <a className="cx-button" href="/waitlist">Join early access</a>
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
          <h2 id="cx-final">See where your next change leads.</h2>
          <InstallCommand command="npx nodedots check" />
        </section>
      </main>
      <Footer />
    </div>
  );
}
