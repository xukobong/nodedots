const steps = [
  { href: "/", name: "Home", text: "What NodeDots does." },
  { href: "/doc", name: "Docs", text: "Run your first check, or look something up." },
  { href: "/doc/rules", name: "Rule reference", text: "What a finding means and how to fix it." },
  { href: "/contact", name: "Contact", text: "Tell us about a broken link or a problem." },
];

/** Ways onward from a dead end: the 404 and error pages. */
export function NextSteps() {
  return (
    <ul className="cx-next-steps">
      {steps.map(step => <li key={step.href}><a href={step.href}><strong>{step.name}</strong><span>{step.text}</span></a></li>)}
    </ul>
  );
}
