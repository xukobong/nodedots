import { rules } from "./rules";

/** Text in backticks renders as inline code. */
export type GuideSection = {
  id: string;
  title: string;
  paragraphs: string[];
  steps?: string[];
  /** One command per entry: each gets its own copy button. */
  commands?: string[];
  code?: { label: string; code: string };
  table?: { columns: string[]; rows: string[][] };
};
export type Guide = { slug: string; title: string; description: string; category: string; status: "live" | "early"; sections: GuideSection[] };

export const guides: Guide[] = [
  {
    slug: "pre-flight-cli", title: "Check before you push", category: "Pre-flight CLI", status: "live",
    description: "Run one command to see what your change affects before you push it.",
    sections: [
      { id: "quickstart", title: "Run your first check", paragraphs: ["You need Node.js 22 or newer, Git, and a repository with at least one commit. Run this inside the repository. There is no account to create, and your code stays on your machine."], commands: ["npx nodedots check"] },
      {
        id: "read-output", title: "Read the result",
        paragraphs: ["This is what you see after reading a new environment variable without adding it to `.env.example`:"],
        code: { label: "Output", code: "MEDIUM · MISSING · CLERK_SECRET_KEY is referenced but not documented\nThis change references CLERK_SECRET_KEY (lib/clerk.ts), but the checked example configuration contains no such name. Deployments using the example as a template will miss it.\n  lib/clerk.ts:1 · Literal environment reference introduced by this change.\n  .env.example:1 · Checked the full .env.example inventory; no match for CLERK_SECRET_KEY.\nNext: Add CLERK_SECRET_KEY to .env.example (or record an explicit external-secret exception) before merging." },
        steps: ["The first line gives the severity, the state, and what was found. An explanation follows.", "The indented lines are the evidence: the file and line behind the finding.", "`Next` says how to resolve it. The [rule reference](/doc/rules) explains every finding in more depth.", "Lines starting with `Unknown` list what NodeDots could not check. Look at those yourself."],
      },
      {
        id: "snapshots", title: "Choose what to check", paragraphs: ["By default, NodeDots compares the tracked files in your working tree with your last commit."],
        table: { columns: ["To check", "Run"], rows: [["Everything you have changed", "`npx nodedots check`"], ["Only what you have staged", "`npx nodedots check --staged`"], ["New files Git doesn't track yet, too", "`npx nodedots check --include-untracked`"], ["Your last commit", "`npx nodedots check --base HEAD~1 --head HEAD`"], ["A repository in another folder", "`npx nodedots check --cwd ../other-repo`"]] },
      },
      { id: "policy", title: "Make it fail when it matters", paragraphs: ["The check is advisory: it reports findings and still succeeds. Add `--fail-on` to make it exit with an error, for example in a script or a Git hook you set up yourself."], commands: ["npx nodedots check --staged --fail-on high"] },
      { id: "install", title: "Install it", paragraphs: ["`npx` is enough for most people. Install the command if you run it often. It has no runtime dependencies and no install scripts, and each release is tested on Linux, macOS, and Windows."], commands: ["npm install --global nodedots"] },
      { id: "scope", title: "Know the limits", paragraphs: ["NodeDots reads code; it doesn't run it. It can miss behavior that only shows at runtime, and a clean result doesn't prove a change is safe. Keep your tests and code review.", "The [CLI reference](/doc/cli-reference#limits) lists what is skipped and the size limits."] },
    ],
  },
  {
    slug: "cli-reference", title: "CLI reference", category: "Pre-flight CLI", status: "live",
    description: "Every option, exit code, output format, and limit of nodedots check.",
    sections: [
      {
        id: "options", title: "Options", paragraphs: [],
        table: { columns: ["Option", "What it does", "Default"], rows: [
          ["`--staged`", "Check staged content and ignore unstaged edits.", "Off"],
          ["`--include-untracked`", "Include new files Git doesn't track. Ignored files stay out. Only for working-tree checks.", "Off"],
          ["`--base REF`", "The commit to compare against. The comparison is direct; NodeDots doesn't look for a merge base.", "`HEAD`"],
          ["`--head REF`", "Compare two commits and ignore local files. Can't be combined with `--staged`.", "Local files"],
          ["`--cwd PATH`", "The repository to check.", "Current folder"],
          ["`--format FORMAT`", "`text`, `json`, `markdown`, or `github`.", "`text`"],
          ["`--fail-on LEVEL`", "Exit 1 when a finding is at this severity or above: `high`, `medium`, or `low`.", "`none`"],
          ["`--require-full`", "Exit 3 when part of the change couldn't be checked, or findings were left out.", "Off"],
          ["`--env-example PATH`", "The example file that new environment variables are checked against, relative to the repository root.", "Found automatically"],
          ["`--help`", "Show usage.", ""],
          ["`--version`", "Show the installed version.", ""],
        ] },
      },
      {
        id: "exit-codes", title: "Exit codes", paragraphs: [],
        table: { columns: ["Exit code", "Meaning"], rows: [["`0`", "The check passed the policy you set. With no policy, it always passes, even with findings."], ["`1`", "A finding reached the `--fail-on` level."], ["`2`", "The check couldn't run: a wrong option, missing Git history, or an unexpected error."], ["`3`", "`--require-full` was set and coverage was incomplete, or findings were left out. This takes priority over exit code 1."]] },
      },
      {
        id: "formats", title: "Output formats", paragraphs: ["The report goes to standard output and errors go to standard error, so you can save a report to a file."],
        table: { columns: ["Format", "Use it for"], rows: [["`text`", "Reading in a terminal."], ["`json`", "Scripts. Includes `schemaVersion`, `cliVersion`, `exitCode`, the snapshot, and the full `report`. This is the only format that includes rule IDs."], ["`markdown`", "Job summaries and pull request comments."], ["`github`", "Annotations in GitHub Actions. The [GitHub Action](/doc/github-action) sets this up for you."]] },
        commands: ["npx nodedots check --format json > preflight.json"],
      },
      {
        id: "limits", title: "Limits", paragraphs: ["Anything skipped is listed in the report. Private `.env` files, `.dev.vars`, credential files, symlinks, generated files, dependencies, and binary files are never read."],
        table: { columns: ["What", "Limit"], rows: [["Size of one file", "1 MB"], ["Changed files", "500"], ["Files read in total", "10,000"], ["Content read from Git, and from local files", "100 MB each"], ["Languages", "JavaScript, TypeScript, and Prisma schemas"]] },
      },
      { id: "source", title: "Build from source", paragraphs: ["The release check runs the tests, then installs the built package in sample repositories."], code: { label: "Terminal", code: "git clone https://github.com/xukobong/nodedots.git\ncd nodedots\nnpm ci\nnpm run cli:release-check" } },
    ],
  },
  {
    slug: "github-action", title: "Check every pull request", category: "GitHub Action", status: "live",
    description: "Run the same check in GitHub Actions, with notes on the changed lines and a report in the job summary.",
    sections: [
      { id: "setup", title: "Add the Action", paragraphs: ["Save this as `.github/workflows/nodedots.yml`. It needs no token or NodeDots account, and your code stays on the runner."], code: { label: ".github/workflows/nodedots.yml", code: "name: NodeDots\non:\n  pull_request:\npermissions:\n  contents: read\njobs:\n  preflight:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v6\n      - uses: actions/setup-node@v6\n        with:\n          node-version: 22\n      - uses: xukobong/nodedots@v0\n        with:\n          fail-on: none" } },
      { id: "output", title: "Read the results", paragraphs: ["Findings appear as notes on the pull request's Files changed tab: errors for high, warnings for medium, and notices for low. The job summary has the full report, with next steps and anything that couldn't be checked.", "The [rule reference](/doc/rules) explains each finding."] },
      {
        id: "inputs", title: "Inputs", paragraphs: ["The step is advisory until you set `fail-on` or `require-full`."],
        table: { columns: ["Input", "What it does", "Default"], rows: [["`fail-on`", "Fail the step when a finding is at this severity or above: `high`, `medium`, or `low`.", "`none`"], ["`require-full`", "Fail the step when part of the change couldn't be checked, or findings were left out.", "`false`"], ["`env-example`", "The example file that new environment variables are checked against.", "Found automatically"], ["`working-directory`", "The repository folder inside the workspace.", "`.`"], ["`summary`", "Write the report to the job summary.", "`true`"], ["`version`", "The exact CLI version to run.", "Set by each Action release"]] },
      },
      {
        id: "versions", title: "Choose a version", paragraphs: ["Avoid `@main`, which runs changes before they are released. The `exit-code` output has the [CLI exit code](/doc/cli-reference#exit-codes) if a later step needs it."],
        table: { columns: ["Reference", "What you get"], rows: [["`xukobong/nodedots@v0`", "The latest 0.x release, updated for you."], ["`xukobong/nodedots@v0.3.1`", "Exactly that release."], ["A full commit SHA", "Exactly that commit."]] },
      },
      { id: "compared", title: "What is compared", paragraphs: ["On a pull request, the Action checks exactly what merging would change. On a push, it compares the pushed commit with the one before it. A push that creates a branch has nothing to compare with, so it is skipped.", "The default `actions/checkout` settings work."] },
    ],
  },
 {slug:"getting-started",title:"Your first pull request review",description:"Connect GitHub, choose a public repository, and follow the impact of a change.",category:"First review",status:"early",sections:[
  {id:"connect",title:"Connect your repository",paragraphs:["Hosted NodeDots reviews supported static relationships in JavaScript and TypeScript repositories. The current beta supports public repositories. You need a GitHub account and access to a repository connected to the Hosted NodeDots GitHub App."],steps:["Choose Get started and sign in with GitHub.","Install Hosted NodeDots on your account or organization. Select the repositories you want to connect; an organization may require an administrator’s approval.","Return to onboarding and open the workspace. Choose your GitHub account and repository."]},
  {id:"review",title:"Run the first review",paragraphs:["Use an existing open pull request. NodeDots reads source at the captured base and head commits; it does not run your repository code."],steps:["Find a PR in Review inbox or paste its GitHub pull request URL.","Choose Review. The progress page shows retrieval, mapping, checking, and report preparation.","Open the completed report. Inspect source evidence, affected files, scope, and unknowns."]},
  {id:"next",title:"Before you merge",paragraphs:["Keep your tests and human review. A report with no observations only describes the examined scope. Configure Shipping setup, record your assessments, and recheck whenever the PR head or base changes."]}
 ]},
 {slug:"reviewing-changes",title:"Read the connected review",description:"Understand the impact map, source evidence, finding states, and saved decisions.",category:"Review",status:"early",sections:[
  {id:"evidence",title:"Start with the evidence",paragraphs:["The impact map connects changed and affected files using relationships recorded by the analysis engine. Select a file or observation to inspect the consequence, source location, confidence explanation, and suggested next step. Source links point to the reviewed commit, rather than a moving branch.","The map displays up to 24 files. Scope & unknowns describes the broader examined scope, skipped files, and relationships that could not be established."]},
  {id:"states",title:"States describe different kinds of evidence",paragraphs:["Confirmed means supported evidence agrees. Missing means something expected is absent from the checked scope. Conflicting means connected parts disagree. Uncertain means the evidence needs verification. Action required means a decision or follow-up is needed.","Severity, confidence, coverage, and your decision are separate. A high-confidence finding does not guarantee that an entire change is safe."]},
  {id:"decisions",title:"Record a decision",paragraphs:["Accepted acknowledges an observation. Dismissed records disagreement. Fixed and intentional record your own assessment. Add a reason for context, or clear the decision to revisit it. A saved decision does not prove that a fix was tested.","Decisions belong to one user and one retained report. Rechecking creates a new report; decisions do not automatically transfer between commits."]},
  {id:"recheck",title:"Recheck after changes",paragraphs:["Recheck latest commit captures the current base and head. Comparison highlights new, persisting, and no-longer-observed fingerprints against your previous eligible report. Disappearance alone is not proof of a fix. Reports and jobs are available for seven days."]}
 ]},
 {slug:"shipping",title:"Prepare a change to ship",description:"Set repository expectations, add intent, inspect CI, and record release preparation.",category:"Ship",status:"early",sections:[
  {id:"policy",title:"Configure shipping policy",paragraphs:["Open Shipping setup for the selected repository. An administrator or maintainer can set critical path prefixes, exact required CI names, expected GitHub reviewers, acknowledgment policy, and team release practices.","Policies are shared with authorized users of the connected repository. Concurrent changes require a reload so one maintainer cannot silently overwrite another’s policy."],steps:["List critical paths such as src/auth/ or db/.","Enter required check names exactly as GitHub displays them.","Add expected reviewer usernames and choose which observations need acknowledgment.","Record your team’s release practices and save the policy."]},
  {id:"intent",title:"Write the intent before implementation",paragraphs:["Repository writers can create a brief for a real PR number: intended outcome, acceptance criteria, and constraints. Load an existing brief before editing it. Acceptance criteria become human-assessed checklist items; NodeDots does not claim to execute or prove them."]},
  {id:"readiness",title:"Inspect independent readiness signals",paragraphs:["Each review shows commit freshness, coverage, unknown areas, recorded acknowledgments, GitHub checks, reviewer approvals, and release preparation. There is no aggregate safety score.","CI is fetched for the reviewed head. Passed, failed, pending, neutral, skipped, and unavailable remain distinct. A missing or ambiguous required name is unavailable. Approvals must match the reviewed head; unavailable or truncated review history cannot establish approval.","If the head or base has changed, recheck. Refresh signals to retrieve a new CI snapshot. These views are advisory and do not configure GitHub branch protection."]},
  {id:"release",title:"Record release preparation",paragraphs:["The checklist combines tests, documentation, rollout and recovery plans, analysis next steps, relevant schema/configuration paths, critical areas, team practices, and acceptance criteria. Done and not-applicable assessments require evidence or a reason. The actor and time remain visible.","Assessments apply to this retained report. Treat them as human decisions and confirm current behavior before shipping."]}
 ]},
 {slug:"sharing",title:"Hand off a review",description:"Export the context and grant individual teammates access without making reports public.",category:"Collaborate",status:"early",sections:[
  {id:"handoff",title:"Copy or download the handoff",paragraphs:["Reviewer handoff exports the reviewed commit, CI snapshot, consequences, source evidence, unknowns, recorded decisions, intent, and release assessments. Copy it or download a text file. NodeDots does not automatically send messages or publish the handoff.","An exported file is a snapshot. Its recipient should check current commits and CI before using it to make a shipping decision."]},
  {id:"access",title:"Grant named review access",paragraphs:["The report owner enters a GitHub username and chooses Grant review access. A grant alone is not enough: the recipient must sign in and have access to this repository through NodeDots. Shared reports appear in the recipient’s retained history.","Recipients can read the report, record their own finding decisions, and record release assessments. They cannot grant further access. A shared link is not a public or anonymous report."]},
  {id:"revoke",title:"Revoke or expire access",paragraphs:["The owner can revoke a grant in Reviewer handoff. Repository access is checked again on saved-report reads. Grants and release assessments expire with the report after seven days and are removed by scheduled cleanup. Exported copies are controlled by the person who downloaded or copied them."]}
 ]},
 {slug:"automatic-reviews",title:"Review new commits automatically",description:"Enable advisory GitHub reviews and understand delivery evidence.",category:"Automate",status:"early",sections:[
  {id:"enable",title:"Enable automatic reviews",paragraphs:["A repository administrator or maintainer enables automatic reviews in Repository context. One maintainer manages automation for each installation/repository. New and updated supported pull requests can create commit-pinned reviews. Draft PRs and private repositories are excluded from automatic review in this beta.","GitHub displays an advisory NodeDots check with a neutral conclusion and a link to the initiating maintainer’s authenticated report. Reports are shared only when the owner grants access."]},
  {id:"delivery",title:"Check delivery, not just configuration",paragraphs:["Shipping setup checks App configuration, PR event subscription, webhook URL, and recent PR delivery for the repository when GitHub makes that metadata available. No recent delivery observed means delivery has not been established from the available history.","If automation is off, signing credentials are missing, or webhook verification is unavailable, review manually while the maintainer investigates. Turning automation off prevents queued automatic jobs from proceeding."]},
  {id:"operators",title:"For self-hosting operators",paragraphs:["Configure a GitHub App with Contents read, Pull requests read, Metadata read, and Checks write. Commit-status visibility may require Commit statuses read. Enable Pull request events and use /api/workspace/github on your app origin with the same webhook secret as the service.","Use Cloudflare D1, the nodedots-reviews queue, and the workspace consumer. Keep App keys, auth secrets, and runner credentials server-side. This public guide describes the hosted workflow; deployment-specific credentials belong in the operator’s secret manager."]}
 ]},
 {slug:"data-and-permissions",title:"Data, permissions, and limitations",description:"Know what NodeDots reads, stores, and leaves unknown.",category:"Understand",status:"early",sections:[
  {id:"scope",title:"Supported scope",paragraphs:["The engine checks supported JavaScript/TypeScript relationships, selected routes, environment references, schemas, and test imports. Dynamic behavior, external services, unsupported languages, and truncated retrieval can remain unknown. Read the coverage notes on every report.","The hosted review path uses deterministic analysis and does not send source to an external AI provider. It never executes repository code, applies fixes, or merges changes."]},
  {id:"storage",title:"Stored information",paragraphs:["Cloudflare D1 stores account/session metadata, encrypted GitHub tokens and report contents, reviewer decisions, repository preferences, shipping policies, briefs, and sharing grants. A queued manual token is erased when the job completes or fails. Reports and jobs expire after seven days; sessions last at most eight hours.","Shipping policies and briefs remain until replaced or cleared. Removing a repository or uninstalling the App prevents access but does not automatically erase retained policy or brief records. See Privacy for the full current notice."]},
  {id:"controls",title:"Your controls",paragraphs:["Select repository access in GitHub App settings. Sign out to remove the current server session. Revoke report grants in the handoff panel. Unsubscribe using the link in a waitlist email. Do not include credentials or unrelated personal data in briefs, assessment notes, or support requests."]}
 ]},
 {slug:"troubleshooting",title:"Troubleshoot the workflow",description:"Resolve sign-in, repository visibility, interrupted reviews, and missing CI signals.",category:"Help",status:"early",sections:[
  {id:"signin",title:"Sign-in does not complete",paragraphs:["Start sign-in again from onboarding rather than reusing an old callback URL. The login flow expires after ten minutes. Allow the necessary first-party cookies. If the problem persists, the operator should verify App client credentials and the exact callback URL for this environment."]},
  {id:"repository",title:"A repository is missing",paragraphs:["Choose the correct account and use Manage repositories to check the NodeDots App installation. An organization administrator may need to approve access or new permissions. Private repositories are unavailable in this beta. Refresh the inbox after updating access."]},
  {id:"jobs",title:"A review is interrupted",paragraphs:["The job page reports actual stages and failures. Retry an interrupted review from the inbox or history. New commits can supersede a captured snapshot; start a new review to capture the current head and base. An expired report cannot be restored through its old link."]},
  {id:"checks",title:"Checks or approvals are unavailable",paragraphs:["Confirm that CI ran on the report’s reviewed head. Match required names exactly. Neutral or skipped does not mean passed, and approvals for an older commit do not count as current approval. Refresh the signals, verify GitHub permissions, or inspect GitHub directly if a list is truncated."]},
  {id:"sharing",title:"A teammate cannot open the report",paragraphs:["Confirm the owner granted the correct username, the teammate is signed in, and the repository is available through that teammate’s NodeDots installation access. Check whether the report has expired or the grant was revoked."]}
 ]}
];

export const liveGuides = guides.filter(guide => guide.status === "live");
export const hostedGuides = guides.filter(guide => guide.status === "early");
export const rulesPage = { href: "/doc/rules", title: "Rule reference", category: "Findings", description: "What each finding means, how to fix it, and when it can be wrong." };

export type DocResult = { href: string; title: string; context: string };

const plain = (text: string) => text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/`/g, "").toLowerCase();

const searchIndex = [
  ...rules.map(rule => ({ href: `${rulesPage.href}#${rule.id}`, title: rule.name, context: rule.id, heading: plain(`${rule.name} ${rule.id} ${rule.example.finding.title}`), body: plain([rule.summary, ...rule.trigger, ...rule.fix, ...rule.limits].join(" ")) })),
  ...guides.flatMap(guide => guide.sections.map(section => ({
    href: `/doc/${guide.slug}#${section.id}`, title: section.title, context: guide.status === "early" ? `${guide.title} (early access)` : guide.title,
    heading: plain(`${section.title} ${guide.title} ${guide.category}`),
    body: plain([...section.paragraphs, ...(section.steps ?? []), ...(section.commands ?? []), section.code?.code ?? "", ...(section.table?.rows.flat() ?? [])].join(" ")),
  }))),
];

/** Entries containing every word, heading matches first, live guides before hosted ones. */
export function searchDocs(query: string): DocResult[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return searchIndex
    .filter(entry => words.every(word => `${entry.heading} ${entry.body}`.includes(word)))
    .map(entry => ({ entry, score: words.filter(word => entry.heading.includes(word)).length }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map(({ entry: { href, title, context } }) => ({ href, title, context }));
}
