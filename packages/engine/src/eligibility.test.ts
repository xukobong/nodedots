import { describe, expect, it } from "vitest";
import { classifyPath, isTestPath } from "./eligibility";
import { analyze } from "./index";

describe("TypeScript module extensions", () => {
  it.each(["src/a.test.mts", "src/a.spec.mts", "src/a.test.cts", "src/a.spec.cts"])(
    "classifies %s as a test",
    (path) => {
      expect(isTestPath(path)).toBe(true);
      expect(classifyPath(path)).toBe("test");
    },
  );

  it.each(["src/a.mts", "src/a.cts"])("classifies %s as regular source", (path) => {
    expect(isTestPath(path)).toBe(false);
    expect(classifyPath(path)).toBe("source");
  });

  it.each(["mts", "cts"])("distinguishes importing and similarly named .%s tests", async (ext) => {
    const path = `src/target.${ext}`;
    const changes = [{ path, base: "export const value = 1;", head: "export const value = 2;" }];
    const findingFor = (report: Awaited<ReturnType<typeof analyze>>) =>
      report.untested.find((finding) => finding.evidence[0]?.path === path);

    expect(findingFor(await analyze({ changes, files: [] }))?.confidence.band).toBe("high");

    const namedTest = `src/target.spec.${ext}`;
    const named = await analyze({ changes, files: [{ path: namedTest, content: "" }] });
    expect(findingFor(named)?.confidence.band).toBe("medium");

    const importing = await analyze({
      changes,
      files: [{ path: `src/regression.test.${ext}`, content: 'import { value } from "./target";' }],
    });
    expect(findingFor(importing)).toBeUndefined();
  });
});
