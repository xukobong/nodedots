import { availabilityLabel, type Availability } from "./availability";

export type NavIcon = "code" | "report" | "check" | "terminal" | "memory" | "test" | "auth" | "database" | "api" | "graph" | "book" | "roadmap" | "history" | "article" | "question" | "shield" | "contact" | "info" | "price" | "x" | "linkedin" | "github";
export type NavGroupId = "product" | "use-cases" | "resources" | "company";
export type NavItem = { id: string; label: string; href: string; description: string; icon: NavIcon; status: Availability; group: NavGroupId; category?: string };
export type NavGroup = { id: NavGroupId; label: string; items: readonly NavItem[] };
const item = (id: string, label: string, href: string, description: string, icon: NavIcon, status: Availability, group: NavGroupId, category?: string): NavItem => ({ id, label, href, description, icon, status, group, category });

export const productItems = [
  item("pre-flight-cli", "Pre-flight CLI", "/doc/pre-flight-cli", "Check a change before you push it.", "terminal", "live", "product"),
  item("github-action", "GitHub Action", "/doc/github-action", "Run the same check on every pull request.", "check", "live", "product"),
  item("hosted", "Hosted NodeDots", "/waitlist", "Impact reports and automatic reviews on GitHub.", "report", "early", "product"),
] as const;
/* Each use case is something the CLI reports today, and links to the rule that reports it. */
const useCase = (id: string, label: string, rule: string, description: string, icon: NavIcon, category: string) => item(id, label, `/doc/rules#${rule}`, description, icon, "live", "use-cases", category);
export const useCaseItems = [
  useCase("broken-imports", "Rename or remove an export", "EXPORT_BREAKAGE_001", "Find the files that still import it.", "code", "Change code safely"),
  useCase("api-contracts", "Change an API route", "API_METHOD_001", "Find requests the route doesn’t handle.", "api", "Change code safely"),
  useCase("untested-changes", "Ship with the right tests", "TEST_COVERAGE_001", "Find changed code with no test.", "test", "Change code safely"),
  useCase("auth-changes", "Change sign-in or permissions", "AUTH_BOUNDARY_001", "Flag every auth file for a closer look.", "auth", "Keep the setup in step"),
  useCase("env-variables", "Add an environment variable", "ENV_EXAMPLE_001", "Keep .env.example complete.", "shield", "Keep the setup in step"),
  useCase("schema-changes", "Change a Prisma enum", "PRISMA_ENUM_001", "Find option lists that no longer match.", "database", "Keep the setup in step"),
] as const;
const docsItem = item("docs", "Docs", "/doc", "Guides for the CLI and the GitHub Action.", "book", "live", "resources");
const contactItem = item("contact", "Contact", "/contact", "Get help or report a problem.", "contact", "live", "resources");
export const resourceItems = [
  item("rules", "Rule reference", "/doc/rules", "What each finding means and how to fix it.", "book", "live", "resources"),
  item("example", "Example report", "/example", "What the CLI finds in a real change.", "report", "live", "resources"),
  item("changelog", "Changelog", "/resources/changelog", "What changed in each release.", "history", "live", "resources"),
  item("roadmap", "Roadmap", "/vision", "What is available and what comes next.", "roadmap", "live", "resources"),
  item("faq", "FAQ", "/#faq", "Short answers to common questions.", "question", "live", "resources"),
  item("security", "Security", "/security", "How your code is handled.", "shield", "live", "resources"),
  contactItem,
] as const;
export const companyItems = [
  item("about", "About", "/about", "What NodeDots is building and who it is for.", "info", "live", "company"),
  { ...contactItem, group: "company" as const },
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
export const directItems = [docsItem, pricingItem] as const;
export const navActions = {
  join: item("join", "Get started", "/doc/pre-flight-cli", "Run your first check with the free CLI.", "terminal", "live", "company"),
  roadmap: item("whats-next", "Roadmap", "/vision", "What is available, in early access, and planned.", "roadmap", "live", "resources"),
  social: item("x", "Follow the story on X", "https://x.com/nodedots", "@nodedots on X (opens in a new tab)", "x", "live", "company"),
  linkedin: item("linkedin", "Follow on LinkedIn", "https://www.linkedin.com/company/nodedots/", "NodeDots on LinkedIn (opens in a new tab)", "linkedin", "live", "company"),
};
export const navText = {
  brand: "NodeDots", home: "NodeDots home", navigation: "Main navigation", footer: "Footer navigation",
  openMenu: "Open navigation", closeMenu: "Close navigation", skip: "Skip to main content",
  copyright: "NodeDots",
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
  { id: "product", label: "Product", links: [footerLink("Pre-flight CLI", "/doc/pre-flight-cli"), footerLink("GitHub Action", "/doc/github-action"), footerLink("Pricing", "/pricing"), footerLink("Changelog", "/resources/changelog"), footerLink("Roadmap", "/vision")] },
  { id: "open-source", label: "Open source", links: [footerLink("Source code", githubProject.href, true), footerLink("Contributing", `${githubProject.href}/blob/main/CONTRIBUTING.md`, true), footerLink("Report an issue", `${githubProject.href}/issues`, true), footerLink("npm package", "https://www.npmjs.com/package/nodedots", true), footerLink("Apache 2.0 license", "/license")] },
  { id: "resources", label: "Resources", links: [footerLink("Docs", "/doc"), footerLink("Rule reference", "/doc/rules"), footerLink("Example report", "/example"), footerLink("FAQ", "/#faq"), footerLink("Security", "/security"), footerLink("llms.txt", "/llms.txt")] },
  { id: "company", label: "Company", links: [footerLink("About", "/about"), footerLink("Contact", "/contact"), footerLink("Privacy", "/privacy"), footerLink("Terms", "/terms"), footerLink("Legal & trust", "/legal")] },
];
export const allNavItems: readonly NavItem[] = [...navGroups.flatMap(group => group.items), ...directItems, ...Object.values(navActions)];
/** Items without a badge are available now. */
export const getNavBadge = (entry: NavItem) => entry.status === "live" ? null : availabilityLabel[entry.status];
