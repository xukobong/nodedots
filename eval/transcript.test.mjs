import { describe, expect, it } from "vitest";
import { change } from "./report.mjs";
import { filesPrinted, summarize } from "./transcript.mjs";

const known = ["lib/money.ts", "lib/tax.ts", "ui/footer.ts", "app/api/orders/[id]/route.ts"];

describe("reading a transcript", () => {
  it("counts files a command prints, not files it searches", () => {
    expect([...filesPrinted("cat lib/money.ts ./lib/tax.ts && grep -n x ui/footer.ts", known)]).toEqual(["lib/money.ts", "lib/tax.ts"]);
    expect([...filesPrinted("sed -n '1,20p' app/api/orders/[id]/route.ts", known)]).toEqual(["app/api/orders/[id]/route.ts"]);
    expect([...filesPrinted("cat lib/*.ts | head", known)]).toEqual(["lib/money.ts", "lib/tax.ts"]);
    expect([...filesPrinted("ls lib; rg footer", known)]).toEqual([]);
  });

  it("adds up tokens for every model, and notices a look outside the app", () => {
    const lines = [
      { type: "system", subtype: "init", model: "m", mcp_servers: [] },
      { type: "assistant", message: { content: [{ type: "tool_use", name: "Read", input: { file_path: "/work/a/lib/tax.ts" } }, { type: "tool_use", name: "Bash", input: { command: "ls /home/someone/secret" } }] } },
      { type: "user", message: { content: [{ type: "tool_result", content: "12345" }] } },
      { type: "result", subtype: "success", total_cost_usd: 0.5, duration_ms: 2000, num_turns: 2, modelUsage: { a: { inputTokens: 1, cacheReadInputTokens: 2, outputTokens: 5 }, b: { inputTokens: 4 } } },
    ].map((line) => JSON.stringify(line));
    expect(summarize(lines, "/work/a", known)).toMatchObject({ filesOpened: 1, textRead: 5, inputTokens: 7, outputTokens: 5, costUsd: 0.5, seconds: 2, outside: ["/home/someone/secret"] });
    expect(summarize(lines.slice(0, 2), "/work/a", known)).toBeNull();
  });
});

describe("comparing arms", () => {
  const runs = (effect) => Array.from({ length: 12 }, (_, task) => [{ task, arm: "plain", x: 100 }, { task, arm: "full", x: 100 * effect(task) }]).flat();

  it("calls a steady change clear and a mixed one not clear", () => {
    const steady = change(runs(() => 0.6), "full", (run) => run.x, "ratio");
    expect(steady.change).toBeCloseTo(-0.4);
    expect(steady.clear).toBe(true);
    expect(change(runs((task) => (task % 2 ? 0.5 : 2)), "full", (run) => run.x, "ratio").clear).toBe(false);
  });
});
