import { exampleFindings } from "@/content/example";

/** The example change's findings, laid out as a pull request check. */
export function FindingList({ label }: { label: string }) {
  return (
    <div className="cx-check" role="group" aria-label={label}>
      <div className="cx-check-row cx-check-head"><span className="cx-check-icon cx-action" aria-hidden="true" />NodeDots Pre-flight<small>{exampleFindings.length} findings</small></div>
      {exampleFindings.map(finding => (
        <div className="cx-check-row" key={finding.fingerprint}><span className={`cx-sev cx-sev-${finding.severity}`}>{finding.severity}</span><span>{finding.title}<code>{finding.evidence[0].path}:{finding.evidence[0].startLine}</code></span></div>
      ))}
    </div>
  );
}
