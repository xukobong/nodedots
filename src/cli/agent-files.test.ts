import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";
import { AGENT_FILES } from "./agent-files";

const files = Object.values(AGENT_FILES).flat();

it.each(files)("keeps integrations/$source equal to what init writes", ({ source, content, section }) => {
  const path = join("integrations", source);
  if (process.env.UPDATE_INTEGRATIONS && !section) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  expect(existsSync(path)).toBe(true);
  const saved = readFileSync(path, "utf8").replaceAll("\r\n", "\n");
  if (section) expect(saved).toContain(`\`\`\`markdown\n${content}\`\`\``);
  else expect(saved).toBe(content);
});
