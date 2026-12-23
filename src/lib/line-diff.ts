export type DiffLine = { kind: "same" | "add" | "remove"; text: string };

/** A line diff for short snippets, by longest common subsequence. */
export function lineDiff(base: string, head: string): DiffLine[] {
  const a = base.trimEnd().split("\n"), b = head.trimEnd().split("\n");
  const common = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) common[i][j] = a[i] === b[j] ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1]);
  const lines: DiffLine[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { lines.push({ kind: "same", text: a[i] }); i++; j++; }
    else if (i < a.length && (j >= b.length || common[i + 1][j] >= common[i][j + 1])) lines.push({ kind: "remove", text: a[i++] });
    else lines.push({ kind: "add", text: b[j++] });
  }
  return lines;
}
