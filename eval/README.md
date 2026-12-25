# Does NodeDots help a coding agent?

This measures it. The same agent makes the same 20 small changes to the same app, with and without NodeDots, and we compare what it read, what it spent, and what it missed.

## The three setups

| Setup | What the agent has |
| --- | --- |
| `plain` | Its own tools: read, search, edit, and a shell |
| `context` | The same, plus the `nodedots_context` tool |
| `full` | The same, plus what `nodedots init --agents claude` adds: both tools, the skill, and the Stop hook |

The model, effort, prompt, and built-in tools are the same in all three. The prompt never mentions NodeDots or says that other files are affected.

## The app and the tasks

[`shop.txt`](shop.txt) holds a small plant shop: about 80 files with routes, a client, shared code, scripts, and tests. It is one text file so that our own checks don't read it as part of this repository.

[`tasks.mjs`](tasks.mjs) holds the tasks. In 18 of them, the change affects other files. In the other two it doesn't, which shows what NodeDots costs when it can't help. The type checker can't see many of the affected places, and NodeDots can't see some of them either.

## How a run is judged

NodeDots has no part in it. A run is correct when hidden checks, the type checker, and the app's own tests all pass. `node eval/grade.mjs --self` proves the judging: for each task, a whole answer has to pass, and an untouched or careless one has to fail.

The agents work in a temporary folder. If one comes across this folder, which holds the answers, its run is thrown out and done again.

## Run it

You need Node.js 22.18 or newer and Claude Code. **This starts AI agents and costs money.** They can run shell commands without asking, and they can read any file your user can, so use a container or a spare machine without other sign-ins.

```bash
npm ci
```

```bash
npm run cli:build
```

```bash
node eval/run.mjs --name my-run --max-usd 10 --runs 1
```

```bash
node eval/report.mjs my-run
```

`--max-usd` is a limit on the whole thing, and each agent also has its own limit. Run the same command again to carry on where it stopped.

## Reading the report

Each task counts the same. The range is a 95% bootstrap range over tasks. If it includes no change, the report says "not clear", and we don't claim it.

What this can't tell you:

- One app, written for this test. Yours is probably larger.
- One agent and one model for each report.
- The tasks were written by the people who make NodeDots. They were fixed before the first run, along with how they are judged.
