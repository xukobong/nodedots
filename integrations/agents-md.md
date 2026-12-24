# Instructions for coding agents

Copy the section below into your repository's `AGENTS.md` or `CLAUDE.md`. It needs a `nodedots` version after 0.3.1, Node.js 22 or newer, and Git.

```markdown
## Before you finish

Run `npx nodedots@0 check --include-untracked --format agent`. If you have already
committed, add `--base` with the commit you started from.

- Fix every `FIX`, then run it again until none remain.
- Tell the user about every `REVIEW`. Don't change code only to clear one.
- Don't act on `UNKNOWN` or `SKIPPED`.
- If you think a `FIX` is wrong, leave the code as it is and say why.

A clean result is advisory. Run the tests as well.
```
