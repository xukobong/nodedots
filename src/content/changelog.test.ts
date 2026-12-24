import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { version } from "@/cli/run";
import { formatDate, releases } from "./changelog";
import { rules } from "./rules";

it("lists releases newest first, up to the released CLI version", () => {
  expect(releases.map(release => release.date)).toEqual(releases.map(release => release.date).sort().reverse());
  expect(releases.map(release => release.version)).toContain(version);
});
it("links only to rules that exist", () => {
  const linked = [...readFileSync("src/content/changelog.ts", "utf8").matchAll(/rule\("([A-Z_0-9]+)"\)/g)].map(match => match[1]);
  for (const id of linked) expect(rules.map(rule => rule.id)).toContain(id);
});
it("formats full dates and months", () => {
  expect(formatDate("2026-12-14")).toBe("14 December 2026");
  expect(formatDate("2026-10")).toBe("October 2026");
});
