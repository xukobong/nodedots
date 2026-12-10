import { StateDot, type DotState } from "./state-dot";

/**
 * Hero visual: one pull request fanning out to the parts of the system it
 * touches, each with its finding state. Positions are percentages of the
 * canvas so the lines and nodes scale together; below 640px the canvas
 * becomes a list with a rail.
 */
const nodes: { state: DotState; title: string; path: string; note: string; y: number }[] = [
  { state: "confirmed", title: "Login page", path: "app/login/page.tsx", note: "Uses the Clerk session", y: 12 },
  { state: "action", title: "Session middleware", path: "middleware.ts", note: "Auth boundary changed", y: 31 },
  { state: "conflicting", title: "Billing lookup", path: "api/billing/customers.ts", note: "Still keyed by Firebase UID", y: 50 },
  { state: "missing", title: "Redirect tests", path: "tests/auth/redirect.test.ts", note: "No signed-out case", y: 69 },
  { state: "uncertain", title: "Webhook handler", path: "api/webhooks/auth.ts", note: "Dynamic import, unverified", y: 88 },
];

const stateLabel: Record<DotState, string> = {
  confirmed: "Confirmed",
  action: "Action required",
  conflicting: "Conflicting",
  missing: "Missing",
  uncertain: "Uncertain",
};

export function ChangeGraph() {
  return (
    <figure className="cg" aria-labelledby="cg-caption">
      <div className="cg-bar">
        <span className="cg-pr">
          <span className="cg-pr-number">#184</span> Replace Firebase Auth with Clerk
        </span>
        <span className="cg-diff">
          <span className="cg-add">+412</span> <span className="cg-del">−198</span>
        </span>
      </div>
      <div className="cg-canvas">
        <svg className="cg-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {nodes.map((node, index) => (
            <path
              key={node.title}
              className={`cg-line cg-line-${node.state}`}
              style={{ animationDelay: `${120 + index * 90}ms` }}
              d={`M 33 50 C 46 50, 46 ${node.y}, 58 ${node.y}`}
              pathLength={1}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <div className="cg-source">
          <span className="cg-source-label">Changed</span>
          <strong>lib/auth.ts</strong>
          <span>Firebase → Clerk</span>
        </div>
        <ol className="cg-nodes">
          {nodes.map((node, index) => (
            <li
              key={node.title}
              className={`cg-node cg-node-${node.state}`}
              style={{ top: `${node.y}%`, animationDelay: `${260 + index * 90}ms` }}
            >
              <StateDot state={node.state} />
              <span className="cg-node-text">
                <span className="cg-node-title">{node.title}</span>
                <span className="cg-node-note">
                  <span className="sr-only">{stateLabel[node.state]}: </span>
                  {node.note}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption id="cg-caption" className="cg-caption">
        <span>One change, five connected parts.</span>
        <span className="cg-caption-strong">3 need attention before merge</span>
      </figcaption>
    </figure>
  );
}
