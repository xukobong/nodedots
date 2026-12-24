---
name: nodedots
description: Shows what a JavaScript or TypeScript file connects to before an edit, and what a change broke before it is done. Use when renaming, moving, or removing code, or changing exports, API routes, or environment variables.
---

## Before you edit

Before you change a file that other code may use, call `nodedots_context` with its
path. Read the files that import what you are changing. `unknown` means it could
not tell, so search for those yourself.

## Before you finish

Call `nodedots_check`. If you have already committed, set `base` to the commit you
started from.

- Fix every `FIX`, then run it again until none remain.
- Tell the user about every `REVIEW`. Don't change code only to clear one.
- Don't act on `UNKNOWN` or `SKIPPED`.
- If you think a `FIX` is wrong, leave the code as it is and say why.

A clean result is advisory. Run the tests as well.

If the tools are not available, run `npx nodedots@0 context path/to/file.ts` and
`npx nodedots@0 check --include-untracked --format agent` instead.
