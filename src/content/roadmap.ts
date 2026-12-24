import type { Availability } from "@/config/availability";

export type RoadmapItem = { status: Availability; name: string; text: string; href?: string };
export type PlannedPage = { id: string; name: string; text: string; href: string };

/** What NodeDots offers, by availability. One source for the home page, roadmap and early access. */
export const roadmap: readonly RoadmapItem[] = [
  { status: "live", name: "Pre-flight CLI", text: "Trace staged files, your working tree, or two commits from the terminal. Free and open source.", href: "/doc/pre-flight-cli" },
  { status: "live", name: "GitHub Action", text: "Run the same trace on every pull request, with annotations on the changed lines.", href: "/doc/github-action" },
  { status: "early", name: "Pull request impact reports", text: "The same trace, posted on every pull request, with a map of what the change reaches." },
  { status: "early", name: "AI change verification", text: "Check what a coding agent changed against everything that depends on it." },
  { status: "early", name: "Automatic reviews", text: "A fresh report on each new commit, delivered as an advisory GitHub review." },
  { status: "planned", name: "NodeDots for coding agents", text: "Your coding agent sees what a file connects to before it edits, and what it broke before it finishes. Free, in the CLI, with no account." },
  { status: "planned", name: "Software memory", text: "Why a file exists, and what has always changed with it.", href: "/product/software-memory" },
  { status: "planned", name: "Architecture drift", text: "Notice when a change pulls away from the structure you intended.", href: "/product/architecture-drift" },
];

/** Planned items with a page of their own, served by /product/[slug]. */
export const plannedPages: readonly PlannedPage[] = roadmap.flatMap(item => item.status === "planned" && item.href ? [{ id: item.href.split("/").pop()!, name: item.name, text: item.text, href: item.href }] : []);

export const upcoming = roadmap.filter(item => item.status !== "live");
export const earlyAccess = roadmap.filter(item => item.status === "early");
