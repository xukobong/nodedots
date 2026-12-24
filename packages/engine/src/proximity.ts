import { normalizePath } from "./eligibility";

function stemOf(path: string): string {
  const base = normalizePath(path).split("/").pop() ?? path;
  return base.replace(/\.(test|spec)\.(tsx?|jsx?|mjs|cjs|mts|cts)$/, "").replace(/\.(tsx?|jsx?|mjs|cjs|mts|cts)$/, "");
}

/** Naming proximity is weaker evidence (docs/09): shared stem, same dir bonus. */
export function isProximate(sourcePath: string, testPath: string): boolean {
  const sourceStem = stemOf(sourcePath).toLowerCase();
  const testStem = stemOf(testPath).toLowerCase();
  if (sourceStem.length < 4 || testStem.length < 4) return false;
  const sameDir =
    normalizePath(sourcePath).split("/").slice(0, -1).join("/") ===
    normalizePath(testPath).split("/").slice(0, -1).join("/");
  const overlap =
    sourceStem === testStem || sourceStem.includes(testStem) || testStem.includes(sourceStem);
  return overlap && (sameDir || sourceStem === testStem);
}
