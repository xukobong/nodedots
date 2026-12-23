const lineClass = (line: string) => {
  const severity = line.match(/^(HIGH|MEDIUM|LOW) · /)?.[1].toLowerCase();
  if (severity) return `cli-title cli-${severity}`;
  if (line.startsWith("$ ")) return "cli-command";
  if (/^ {2}\S/.test(line)) return "cli-evidence";
  return /^(Policy|Advisory|\d+ selected)/.test(line) ? "cli-dim" : "";
};

/** Printed CLI text, coloured by severity. Lines wrap, so nothing scrolls sideways. */
export function CliOutput({ lines, label }: { lines: readonly string[]; label: string }) {
  return (
    <pre className="cx-terminal cli-output" role="group" aria-label={label}>
      <code>{lines.map((line, index) => <span key={index} className={`cli-line ${lineClass(line)}`}>{line || " "}{"\n"}</span>)}</code>
    </pre>
  );
}
