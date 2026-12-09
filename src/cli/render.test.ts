import { describe, expect, it } from "vitest";
import { analyze } from "@nodedots/engine";
import { markdownText, renderGithub, renderMarkdown } from "./render";

const metadata = { mode: "commits", base: "a".repeat(40), head: "b".repeat(40), selectedChanges: 1 };
const policy = { failOn: "none", requireFull: false, exitCode: 0 };

// A fetch URL is repository-controlled text that reaches finding titles.
const hostileUrl = "/api/x|y`<img src=x>`%0A::error::owned\\n**bold**";

async function hostileReport() {
  return analyze(
    {
      files: [],
      changes: [
        {
          path: "src/a,b:c|d.ts",
          base: null,
          head: `export const load = () => fetch(${JSON.stringify(hostileUrl)});\n`,
        },
      ],
    },
    { enrichment: false },
  );
}

describe("markdown renderer", () => {
  it("escapes markup in repository text", () => {
    expect(markdownText("a|b <i>x</i> [l](u) `c`")).toBe("a\\|b \\<i\\>x\\</i\\> \\[l\\]\\(u\\) \\`c\\`");
  });

  it("renders a table and details without raw markup from findings", async () => {
    const output = renderMarkdown(await hostileReport(), metadata, policy);
    expect(output).toContain("## NodeDots Pre-flight");
    expect(output).toContain("`aaaaaaa` → `bbbbbbb`");
    expect(output).toContain("| Severity | State | Finding | Location |");
    expect(output).not.toMatch(/(^|[^\\])<img/m);
    for (const row of output.split("\n").filter((line) => line.startsWith("| ") && !line.startsWith("| ---"))) {
      // Unescaped pipes would add table columns.
      expect(row.replace(/\\\|/g, "").split("|")).toHaveLength(6);
    }
  });

  it("says when nothing was found", async () => {
    const report = await analyze({ files: [], changes: [] }, { enrichment: false });
    expect(renderMarkdown(report, { ...metadata, selectedChanges: 0 }, policy)).toContain("No changes selected.");
  });
});

describe("github annotation renderer", () => {
  it("writes one escaped annotation line per finding", async () => {
    const output = renderGithub(await hostileReport(), metadata, policy);
    const commands = output.split("\n").filter((line) => line.startsWith("::"));
    expect(commands.length).toBeGreaterThan(0);
    for (const command of commands) {
      expect(command).toMatch(/^::(error|warning|notice) /);
      // Hostile text cannot start a second command on the same line.
      expect(command.indexOf("::", 2)).toBe(command.lastIndexOf("::", command.indexOf("::", 2)));
    }
    const route = commands.find((line) => line.includes("No route matches"));
    expect(route).toContain("file=src/a%2Cb%3Ac|d.ts");
    expect(route).toContain("line=1");
    expect(route).toContain("%250A");
    expect(output.split("\n").some((line) => line.startsWith("::error::owned"))).toBe(false);
  });
});
