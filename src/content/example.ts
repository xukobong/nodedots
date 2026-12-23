/**
 * The example change behind the home page and /example. example.test.ts puts
 * these files in a Git repository, runs the CLI on them, and compares the
 * result with example-report.json, so what the site shows is what the CLI
 * prints. After a change to the engine or this file, run
 * `UPDATE_EXAMPLE=1 npx vitest run src/content/example.test.ts`.
 */
import saved from "./example-report.json";
import type { ImpactReport } from "@nodedots/engine/types";
import { findings } from "@/workspace/model";

/** `base: null` adds the file. A file whose sides match is not part of the change. */
export type ExampleFile = { path: string; base: string | null; head: string };

const checkoutPage = `import { findCustomer } from "@/billing/lookup";

export default async function CheckoutPage() {
  const customer = await findCustomer();
  return <h1>Welcome back, {customer.name}</h1>;
}
`;

const billingLookup = `import { getUser } from "@/lib/auth";

const customers = new Map([["user_1", { name: "Ada" }]]);

export async function findCustomer() {
  const user = await getUser();
  return customers.get(user.id) ?? { name: "guest" };
}
`;

const tsconfig = `{ "compilerOptions": { "jsx": "preserve", "paths": { "@/*": ["./src/*"] } } }
`;

const envExample = `DATABASE_URL=
SESSION_SECRET=
`;

export const exampleFiles: readonly ExampleFile[] = [
  {
    path: "src/lib/auth.ts",
    base: `import { cookies } from "next/headers";

export async function getUser() {
  const token = (await cookies()).get("session")?.value;
  return verify(token, process.env.SESSION_SECRET);
}

function verify(token: string | undefined, secret: string | undefined) {
  return { id: token && secret ? "user_1" : "anonymous" };
}
`,
    head: `import { cookies } from "next/headers";

export async function getSession() {
  const token = (await cookies()).get("__session")?.value;
  return verify(token, process.env.CLERK_SECRET_KEY);
}

function verify(token: string | undefined, secret: string | undefined) {
  return { userId: token && secret ? "user_1" : null };
}
`,
  },
  {
    path: "src/app/login/page.tsx",
    base: `import { getUser } from "@/lib/auth";

export default async function LoginPage() {
  const user = await getUser();
  return <p>{user.id === "anonymous" ? "Sign in" : "Signed in"}</p>;
}
`,
    head: `import { getSession } from "@/lib/auth";

export default async function LoginPage() {
  const session = await getSession();
  return <p>{session.userId ? "Signed in" : "Sign in"}</p>;
}
`,
  },
  { path: "src/billing/lookup.ts", base: billingLookup, head: billingLookup },
  { path: "src/app/checkout/page.tsx", base: checkoutPage, head: checkoutPage },
  { path: "tsconfig.json", base: tsconfig, head: tsconfig },
  { path: ".env.example", base: envExample, head: envExample },
];

export const exampleReport = saved.report as unknown as ImpactReport;
export const exampleFindings = findings(exampleReport);
/** What `npx nodedots check --staged` prints, one entry per line. */
export const exampleOutput: readonly string[] = saved.output;
