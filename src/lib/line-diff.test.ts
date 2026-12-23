import { expect, it } from "vitest";
import { lineDiff } from "./line-diff";

const text = (base: string, head: string) => lineDiff(base, head).map(line => ({ same: " ", add: "+", remove: "-" })[line.kind] + line.text);

it("lists removed lines before added ones and keeps shared lines", () => {
  expect(text("a\nb\nc\n", "a\nx\nc\n")).toEqual([" a", "-b", "+x", " c"]);
});
it("handles lines added or removed at the end", () => {
  expect(text("a", "a\nb")).toEqual([" a", "+b"]);
  expect(text("a\nb", "a")).toEqual([" a", "-b"]);
});
