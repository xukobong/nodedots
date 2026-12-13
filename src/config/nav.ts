export type NavStatus = "live" | "planned" | "tba";
export type NavIcon = "code" | "report" | "check" | "terminal" | "memory" | "test" | "auth" | "database" | "api" | "graph" | "book" | "roadmap" | "history" | "article" | "question" | "shield" | "contact" | "info" | "price" | "x" | "linkedin" | "github";
export type NavGroupId = "product" | "use-cases" | "resources" | "company";
export type NavItem = { id: string; label: string; href: string; description: string; icon: NavIcon; status: NavStatus; group: NavGroupId; category?: string; liveSoon?: boolean };
export type NavGroup = { id: NavGroupId; label: string; items: readonly NavItem[] };
const item = (id: string, label: string, href: string, description: string, icon: NavIcon, status: NavStatus, group: NavGroupId, category?: string, liveSoon = false): NavItem => ({ id, label, href, description, icon, status, group, category, liveSoon });

export const productItems = [
  item("pre-flight-cli", "Pre-flight CLI", "/product/pre-flight-cli", "Local checks before you push. Run npx nodedots check.", "terminal", "live", "product"),
  item("github-action", "GitHub Action", "/doc/github-action", "The same check on every pull request.", "check", "live", "product"),
  item("impact-reports", "Pull request impact reports", "/#roadmap", "What a change touches, misses, or breaks.", "report", "live", "product", undefined, true),
  item("ai-verification", "AI code verification", "/#roadmap", "Check what a coding agent forgot.", "check", "live", "product", undefined, true),
  item("software-memory", "Software memory", "/product/software-memory", "Why does this exist? What changes with it?", "memory", "planned", "product"),
] as const;
export const useCaseItems = [
  item("missed-work", "Catch what a pull request missed", "/#roadmap", "Review the work around a code change.", "report", "live", "use-cases", "Review and merge", true),
  item("agent-changes", "Verify AI-generated changes", "/#roadmap", "Look for the work a coding agent left behind.", "check", "live", "use-cases", "Review and merge", true),
  item("untested-changes", "Find untested behavior changes", "/#roadmap", "Review missing tests before merging.", "test", "live", "use-cases", "Review and merge", true),
  item("auth-migration", "Switch auth providers (Firebase to Clerk)", "/#hero-title", "Follow a new identity into billing and tests.", "auth", "live", "use-cases", "Migrate safely", true),
  item("database-migration", "Change database schemas and migrations", "/#roadmap", "Review schema assumptions and missing backfills.", "database", "live", "use-cases", "Migrate safely", true),
  item("api-contracts", "Update API contracts without drift", "/#roadmap", "Check assumptions between routes and callers.", "api", "live", "use-cases", "Migrate safely", true),
  item("why-this-file", "Why does this file exist?", "/product/why-this-file", "Explore the purpose and history of a file.", "memory", "planned", "use-cases", "Understand your system"),
  item("dependencies", "See what depends on this", "/#how-it-works", "Review affected code and its evidence.", "graph", "live", "use-cases", "Understand your system", true),
  item("architecture-drift", "Spot architecture drift", "/product/architecture-drift", "Explore changes that move away from the intended architecture.", "graph", "planned", "use-cases", "Understand your system"),
] as const;
export const resourceItems = [
  item("docs", "Docs", "/doc", "Connect GitHub, review changes, and prepare releases.", "book", "live", "resources"),
  item("roadmap", "Roadmap", "/vision", "What's next for NodeDots.", "roadmap", "live", "resources"),
  item("changelog", "Changelog", "/resources/changelog", "Release notes for the CLI and GitHub Action.", "history", "live", "resources"),
  item("blog", "Blog", "/resources/blog", "Product stories and practical examples are to be announced.", "article", "tba", "resources"),
  item("faq", "FAQ", "/#faq", "Answers about the product and early access.", "question", "live", "resources"),
  item("security", "Security and data handling", "/security", "Current repository access, data handling, and reporting guidance.", "shield", "live", "resources"),
  item("contact", "Contact", "/contact", "Find NodeDots and join the conversation.", "contact", "live", "resources"),
] as const;
export const companyItems = [
  item("about", "About", "/about", "What NodeDots is building and who it is for.", "info", "live", "company"),
  { ...resourceItems[6], group: "company" as const },
  item("privacy", "Privacy", "/privacy", "Waitlist, GitHub account, and repository data handling.", "shield", "live", "company"),
  item("legal", "Legal & trust", "/legal", "Terms, cookies, security, and analysis disclosures.", "shield", "live", "company"),
] as const;
export const navGroups: readonly NavGroup[] = [
  { id: "product", label: "Product", items: productItems },
  { id: "use-cases", label: "Use cases", items: useCaseItems },
  { id: "resources", label: "Resources", items: resourceItems },
  { id: "company", label: "Company", items: companyItems },
];
export const pricingItem = item("pricing", "Pricing", "/pricing", "The CLI and GitHub Action are free. Hosted pricing to be announced.", "price", "live", "resources");
export const directItems = [resourceItems[0], pricingItem] as const;
export const navActions = {
  example: item("example", "See an example", "/#available", "Explore an illustrative pull request review.", "report", "live", "product"),
  join: item("join", "Get started", "/doc/pre-flight-cli", "Run your first check with the free CLI.", "terminal", "live", "company"),
  roadmap: item("whats-next", "Roadmap", "/vision", "What is available, in early access, and planned.", "roadmap", "live", "resources"),
  social: item("x", "Follow the story on X", "https://x.com/nodedots", "@nodedots on X (opens in a new tab)", "x", "live", "company"),
  linkedin: item("linkedin", "Follow on LinkedIn", "https://www.linkedin.com/company/nodedots/", "NodeDots on LinkedIn (opens in a new tab)", "linkedin", "live", "company"),
};
export const navText = {
  brand: "NodeDots", home: "NodeDots home", navigation: "Main navigation", footer: "Footer navigation",
  openMenu: "Open navigation", closeMenu: "Close navigation", skip: "Skip to main content",
  planned: "Planned", tba: "TBA", liveSoon: "Early access", copyright: "NodeDots",
  tagline: "Connect the dots before you act.",
  footerSummary: "Free, open-source pre-flight checks that trace a TypeScript or Next.js change before you merge it.",
  license: "Apache 2.0 licensed.",
};
export const githubProject = { label: "GitHub", repo: "xukobong/nodedots", href: "https://github.com/xukobong/nodedots", description: "NodeDots on GitHub (opens in a new tab)" } as const;
export type FooterLink = { label: string; href: string; external?: boolean };
export type FooterColumn = { id: string; label: string; links: readonly FooterLink[] };
const footerLink = (label: string, href: string, external = false): FooterLink => ({ label, href, external });
/* Footer columns: every link appears once and opens something usable today.
   Cookies and the AI disclosure are reached through Legal & trust. */
export const footerColumns: readonly FooterColumn[] = [
  { id: "product", label: "Product", links: [footerLink("Pre-flight CLI", "/product/pre-flight-cli"), footerLink("GitHub Action", "/doc/github-action"), footerLink("Pricing", "/pricing"), footerLink("Changelog", "/resources/changelog"), footerLink("Roadmap", "/vision")] },
  { id: "open-source", label: "Open source", links: [footerLink("Source code", githubProject.href, true), footerLink("Contributing", `${githubProject.href}/blob/main/CONTRIBUTING.md`, true), footerLink("Report an issue", `${githubProject.href}/issues`, true), footerLink("npm package", "https://www.npmjs.com/package/nodedots", true), footerLink("Apache 2.0 license", "/license")] },
  { id: "resources", label: "Resources", links: [footerLink("Docs", "/doc"), footerLink("FAQ", "/#faq"), footerLink("Security", "/security"), footerLink("llms.txt", "/llms.txt")] },
  { id: "company", label: "Company", links: [footerLink("About", "/about"), footerLink("Contact", "/contact"), footerLink("Privacy", "/privacy"), footerLink("Terms", "/terms"), footerLink("Legal & trust", "/legal")] },
];
export const allNavItems: readonly NavItem[] = [...navGroups.flatMap(group => group.items), ...directItems, ...Object.values(navActions)];
export const comingSoonItems = allNavItems.filter(entry => entry.status !== "live");
export const getNavBadge = (entry: NavItem) => entry.status === "planned" ? navText.planned : entry.status === "tba" ? navText.tba : entry.liveSoon ? navText.liveSoon : null;
