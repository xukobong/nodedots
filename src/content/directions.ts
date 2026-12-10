// Future directions from overview.md: the same idea of connecting the dots,
// applied beyond code. These stay in exploration; code ships first.
export type Direction = { name: string; state: string; title: string; description: string; example: string };
export const directions: readonly Direction[] = [
  {
    name: "NodeDots Apply",
    state: "action",
    title: "Before you submit",
    description:
      "Check an opportunity against your documents, experience, eligibility, required materials, and deadlines.",
    example: "Applications · grants · fellowships",
  },
  {
    name: "NodeDots Contracts",
    state: "conflicting",
    title: "Before you commit",
    description:
      "Connect obligations, deliverables, notice periods, renewals, and conditions so nothing important stays hidden in the agreement.",
    example: "Payments · schedules · renewals",
  },
  {
    name: "NodeDots Research",
    state: "uncertain",
    title: "Before you conclude",
    description:
      "Trace claims back to sources, methods, datasets, and literature to reveal gaps and contradictions in a study.",
    example: "Questions · evidence · conclusions",
  },
  {
    name: "NodeDots Business",
    state: "missing",
    title: "Before you apply",
    description:
      "Map requirements, documents, forms, approvals, and ongoing obligations through complex institutional processes.",
    example: "Registration · permits · compliance",
  },
  {
    name: "NodeDots Verify",
    state: "confirmed",
    title: "Before you trust",
    description:
      "Check what a claim is actually supported by across documents, links, screenshots, messages, and reports.",
    example: "Claims · sources · context",
  },
  {
    name: "NodeDots Decisions",
    state: "action",
    title: "Before you act",
    description:
      "Make the unknowns visible: what you know, what is missing, what conflicts, and what to verify next.",
    example: "Choices · evidence · next steps",
  },
];
