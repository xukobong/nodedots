export const clarityHeadlineLines = ["Connect the dots", "before you act."] as const;
export const clarityHeadline = clarityHeadlineLines.join(" ");
export const clarityDescription = "Every change reaches further than its diff. NodeDots traces it through the code, configuration, and tests it touches, and shows you what has to move with it, with the evidence.";
export const clarityTitle = "NodeDots: Connect the dots before you act";
export const clarityTrust = "Early access. One email when it opens.";
export const scenarioCaptions: Record<string, string> = {
  auth: "In this example, a developer replaces Firebase Auth with Clerk. NodeDots finds the one place that still uses the old ID.",
  deletion: "In this example, a developer adds account deletion. NodeDots finds the billing, uploaded files, and sessions left behind.",
  roles: "In this example, a developer adds team roles. NodeDots finds an outdated selector, missing permission tests, and a migration that needs a backfill.",
};
