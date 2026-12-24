# AGENTS.md

For Codex and other agents that read `AGENTS.md`. `npx nodedots@0 init --agents codex` adds it for you, or copy the sections below. They need a `nodedots` version after 0.3.1, Node.js 22 or newer, and Git.

```markdown
## Before you edit

Before you change a file that other code may use, run
`npx nodedots@0 context path/to/file.ts`. Read the files that import what you are
changing. `unknown` means the check could not tell, so search for those yourself.

## Before you finish

Run `npx nodedots@0 check --include-untracked --format agent`. If you have already
committed, add `--base` with the commit you started from.

- Fix every `FIX`, then run it again until none remain.
- Tell the user about every `REVIEW`. Don't change code only to clear one.
- Don't act on `UNKNOWN` or `SKIPPED`.
- If you think a `FIX` is wrong, leave the code as it is and say why.

A clean result is advisory. Run the tests as well.
```
