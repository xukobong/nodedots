# NodeDots for coding agents

These files let a coding agent see what a file connects to before it edits, and what it broke before it finishes. They need a `nodedots` version after 0.3.1, Node.js 22 or newer, and Git.

Run this in your repository to add the ones it uses. Files you already have are never changed; you get the part to add by hand.

```bash
npx nodedots@0 init --agents
```

To choose, list them: `--agents claude,cursor,codex`.

| Agent | Files | What they do |
| --- | --- | --- |
| Claude Code | [`mcp.json`](claude-code/mcp.json) → `.mcp.json`<br>[`settings.json`](claude-code/settings.json) → `.claude/settings.json`<br>[`SKILL.md`](claude-code/SKILL.md) → `.claude/skills/nodedots/SKILL.md` | Adds the two tools, a hook that checks before Claude stops, and when to use them. |
| Cursor | [`mcp.json`](cursor/mcp.json) → `.cursor/mcp.json`<br>[`nodedots.mdc`](cursor/nodedots.mdc) → `.cursor/rules/nodedots.mdc` | Adds the two tools and a rule on when to use them. |
| Codex and others | [`agents-md.md`](agents-md.md) → `AGENTS.md` | Tells the agent which commands to run. |

Any other MCP client can start the server with `npx -y nodedots@0 mcp`. It runs on your machine, reads the repository it is started in, and has two read-only tools: `nodedots_context` and `nodedots_check`.

## The Claude Code hook

When Claude is about to stop, the hook checks your uncommitted changes. If they have a high-severity `FIX`, such as an import they broke, Claude gets it back to fix. It does this once per turn and never for a `REVIEW`, so a wrong finding can't trap it. If the check can't run, Claude stops as usual.
