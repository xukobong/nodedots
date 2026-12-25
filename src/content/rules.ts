/**
 * The rule reference at /doc/rules. rules.test.ts runs every example through
 * the engine, so a rule that changes severity, title, or ID fails the suite
 * until this page says the same thing.
 */
export type RuleExampleFile = { path: string; base: string | null; head: string | null; unchanged?: boolean };
export type RuleDoc = {
  id: string;
  name: string;
  severity: string;
  summary: string;
  trigger: string[];
  example: { files: RuleExampleFile[]; code: string; finding: { severity: "high" | "medium" | "low"; state: string; title: string } };
  fix: string[];
  limits: string[];
};

export const rules: RuleDoc[] = [
  {
    id: "EXPORT_BREAKAGE_001",
    name: "Removed export is still imported",
    severity: "High",
    summary: "A changed file no longer exports a name that another file imports.",
    trigger: [
      "You removed or renamed an export, or deleted the file, and another file still imports the old name.",
      "Imports are followed through `tsconfig` and `jsconfig` path aliases, `#` imports in `package.json`, and `export *` barrel files.",
    ],
    example: {
      files: [
        { path: "lib/billing.ts", base: "export function getCustomer() {}\n", head: "export function findCustomer() {}\n" },
        { path: "app/checkout/page.tsx", base: null, head: 'import { getCustomer } from "../../lib/billing";\nexport default function Page() { return getCustomer(); }\n', unchanged: true },
      ],
      code: '// lib/billing.ts\n- export function getCustomer() {}\n+ export function findCustomer() {}\n\n// app/checkout/page.tsx (not changed)\nimport { getCustomer } from "../../lib/billing";',
      finding: { severity: "high", state: "MISSING", title: "getCustomer was removed but is still imported" },
    },
    fix: ["Update the importing file to the new name, or restore the export.", "If the name moved, re-export it from the old file until every importer has changed."],
    limits: ["Namespace imports (`import * as billing`) don't name what they use, so they are listed as Unknown instead of reported.", "Code outside this repository that imports the package isn't visible."],
  },
  {
    id: "API_METHOD_001",
    name: "Route doesn't handle the request method",
    severity: "High",
    summary: "A `fetch()` call sends a method that the matching Next.js route doesn't export.",
    trigger: [
      "The URL and the method are both written as literals, and the matching route handler has no export for that method.",
      "`OPTIONS` always counts as handled, and so does `HEAD` on a route that exports `GET`, as in Next.js.",
    ],
    example: {
      files: [
        { path: "app/api/users/route.ts", base: null, head: "export async function GET() { return Response.json([]); }\n", unchanged: true },
        { path: "components/remove-user.tsx", base: "export const removeUser = () => null;\n", head: 'export const removeUser = () => fetch("/api/users", { method: "DELETE" });\n' },
      ],
      code: '// app/api/users/route.ts\nexport async function GET() { … }\n\n// components/remove-user.tsx\nfetch("/api/users", { method: "DELETE" });',
      finding: { severity: "high", state: "CONFLICTING", title: "DELETE /api/users is not handled by the route" },
    },
    fix: ["Export a handler for the method from the route file, or change the caller to a method the route supports."],
    limits: ["A method held in a variable isn't checked.", "The check covers the whole repository, so it can report a mismatch that was there before your change."],
  },
  {
    id: "API_ROUTE_001",
    name: "No route matches the request",
    severity: "Medium",
    summary: "A `fetch()` call to a path on your own site has no matching Next.js route.",
    trigger: [
      "The URL starts with `/` and matches no App Router `route` file or `pages/api` file.",
      "Dynamic, catch-all, and optional catch-all segments count as matches, and so do template values such as `/api/users/${id}`.",
    ],
    example: {
      files: [
        { path: "app/api/invoices/route.ts", base: "export async function GET() { return Response.json([]); }\n", head: null },
        { path: "components/invoices.tsx", base: null, head: 'export const load = () => fetch("/api/invoices");\n', unchanged: true },
      ],
      code: '// app/api/invoices/route.ts was deleted\n\n// components/invoices.tsx (not changed)\nfetch("/api/invoices");',
      finding: { severity: "medium", state: "MISSING", title: "No route matches /api/invoices" },
    },
    fix: ["Restore the route, or change the caller to the new path."],
    limits: [
      "It can be wrong when something other than a route file answers the request: a rewrite or proxy, a separate backend on the same domain, or a static file in `public/`.",
      "The check covers the whole repository, so it can report a call that was there before your change.",
    ],
  },
  {
    id: "AUTH_BOUNDARY_001",
    name: "Auth file changed",
    severity: "High",
    summary: "A change touches a file that looks like part of sign-in or access control.",
    trigger: ["A changed file or folder is named `middleware`, `auth`, `session`, `permission`, or `role`, singular or plural.", "This is a reminder to review, not a detected bug. Every such change is reported, even a small one."],
    example: {
      files: [{ path: "middleware.ts", base: "export function middleware() { return 1; }\n", head: "export function middleware() { return 2; }\n" }],
      code: "// middleware.ts\nAny edit to this file is reported.",
      finding: { severity: "high", state: "ACTION_REQUIRED", title: "Auth boundary changed: middleware.ts" },
    },
    fix: ["Have someone check session handling, access checks, and redirects by hand. Nothing in the code needs to change to resolve it."],
    limits: ["It matches on the file path alone, so a file such as `role.tsx` that only draws a label is reported too.", "With `--fail-on high`, any change to an auth file fails the check."],
  },
  {
    id: "PRISMA_ENUM_001",
    name: "Option list and enum disagree",
    severity: "High",
    summary: "A list of strings in your code shares values with a Prisma `enum` but doesn't match it.",
    trigger: ["An array of two to eight strings has at least one value in common with an enum in a `.prisma` file, and either side has a value the other lacks."],
    example: {
      files: [
        { path: "prisma/schema.prisma", base: "enum Role {\n  ADMIN\n  MEMBER\n}\n", head: "enum Role {\n  ADMIN\n  MEMBER\n  OWNER\n}\n" },
        { path: "components/picker.tsx", base: null, head: 'export const OPTIONS = ["ADMIN", "MEMBER"];\n', unchanged: true },
      ],
      code: '// prisma/schema.prisma\nenum Role {\n  ADMIN\n  MEMBER\n+ OWNER\n}\n\n// components/picker.tsx (not changed)\nexport const OPTIONS = ["ADMIN", "MEMBER"];',
      finding: { severity: "high", state: "CONFLICTING", title: "Option list and Role enum disagree" },
    },
    fix: ["Add the missing value to the list, or remove the one the schema rejects.", "Where you can, build the list from the generated Prisma enum so the two can't drift."],
    limits: ["A list that leaves a value out on purpose is reported too, with medium confidence.", "An unrelated list that happens to share a word with an enum can be reported."],
  },
  {
    id: "ENV_EXAMPLE_001",
    name: "Environment variable isn't documented",
    severity: "Medium",
    summary: "A changed file reads a new environment variable that your example file doesn't list.",
    trigger: [
      "The name is new to the changed file and absent from the example file.",
      "The example file is the first of `.env.example`, `.env.sample`, `.env.template`, `.env.local.example`, or `.env.defaults` at the repository root, or the one you pass with `--env-example`.",
    ],
    example: {
      files: [
        { path: "lib/clerk.ts", base: "export const key = 1;\n", head: "export const key = process.env.CLERK_SECRET_KEY;\n" },
        { path: ".env.example", base: null, head: "DATABASE_URL=\n", unchanged: true },
      ],
      code: "// lib/clerk.ts\n+ export const key = process.env.CLERK_SECRET_KEY;\n\n// .env.example\nDATABASE_URL=",
      finding: { severity: "medium", state: "MISSING", title: "CLERK_SECRET_KEY is referenced but not documented" },
    },
    fix: ["Add the name to your example file with an empty or placeholder value. Never put a real secret there."],
    limits: ["Variables your host sets for you, such as `NODE_ENV`, are reported unless the example file lists them.", "With no example file, the names are listed as Unknown. Your real `.env` files are never read."],
  },
  {
    id: "TEST_COVERAGE_001",
    name: "Changed code has no related test",
    severity: "Medium when changed, low when new",
    summary: "You changed or added an export, and no test file imports the file it's in.",
    trigger: ["The code of an exported function or value changed. Comments, formatting, and type-only changes don't count.", "Next.js pages, layouts, config files, and other framework files are skipped."],
    example: {
      files: [{ path: "lib/tax.ts", base: "export function calculateTax(n: number) { return n * 0.2; }\n", head: "export function calculateTax(n: number) { return n * 0.25; }\n" }],
      code: "// lib/tax.ts, with no test that imports it\n- export function calculateTax(n: number) { return n * 0.2; }\n+ export function calculateTax(n: number) { return n * 0.25; }",
      finding: { severity: "medium", state: "MISSING", title: "Changed behavior without a related test" },
    },
    fix: ["Add a test that imports the file and covers the change."],
    limits: ["A test that reaches the code through another file, or end to end, isn't counted.", "An import is enough to pass. The rule doesn't check that the test covers your change."],
  },
];
