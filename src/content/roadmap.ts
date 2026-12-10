import type { Availability } from "@/components/page-kit";

export type RoadmapItem = { status: Availability; name: string; text: string; href?: string };

/** What NodeDots offers, by availability. One source for the home page, roadmap and early access. */
export const roadmap: readonly RoadmapItem[] = [
  { status: "live", name: "Pre-flight CLI", text: "Trace staged files, your working tree, or two commits from the terminal. Free and open source.", href: "/doc/pre-flight-cli" },
  { status: "live", name: "GitHub Action", text: "Run the same trace on every pull request, with annotations on the changed lines.", href: "https://github.com/xukobong/nodedots/blob/main/docs/github-action.md" },
  { status: "early", name: "Pull request impact reports", text: "The same trace, posted on every pull request, with a map of what the change reaches." },
  { status: "early", name: "AI change verification", text: "Check what a coding agent changed against everything that depends on it." },
  { status: "early", name: "Automatic reviews", text: "A fresh report on each new commit, delivered as an advisory GitHub review." },
  { status: "planned", name: "Software memory", text: "Why a file exists, and what has always changed with it.", href: "/product/software-memory" },
  { status: "planned", name: "Architecture drift", text: "Notice when a change pulls away from the structure you intended.", href: "/product/architecture-drift" },
];

export const upcoming = roadmap.filter(item => item.status !== "live");
export const earlyAccess = roadmap.filter(item => item.status === "early");
