# GitHub Action

NodeDots Pre-flight runs in your own workflow. It reads the checked-out
repository, writes a Markdown report to the job summary, and annotates
findings inline on the pull request. No GitHub App, token, or NodeDots
account is needed, and source code does not leave the runner.

> The action runs the `nodedots` CLI from npm. Version 0.2.0 (the first
> with `--format markdown` and `--format github`) must be published before
> the action can be used; see [CLI release](cli-release.md).

## Usage

```yaml
name: NodeDots
on:
  pull_request:

permissions:
  contents: read

jobs:
  preflight:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with:
          node-version: 22
      - uses: xukobong/nodedots@main
        with:
          fail-on: none
```

Pin the action to a release tag or commit SHA rather than `main` once one
is published.

## What is compared

| Event | Base | Head |
| --- | --- | --- |
| `pull_request` | First parent of the checked-out merge commit (the base branch tip) | The merge commit |
| `push` | `github.event.before` | The pushed commit |

For pull requests this is exactly what merging would change: commits that
reached the base branch separately are not reported. The default
`actions/checkout` settings work; the action fetches the one extra parent
commit it needs. A push that creates a branch has no previous commit and
is skipped.

## Inputs

| Input | Default | Meaning |
| --- | --- | --- |
| `version` | `0.2.0` | Exact `nodedots` CLI version to run. |
| `fail-on` | `none` | Fail the step when a finding reaches `high`, `medium`, or `low`. Uncertain findings never fail it. |
| `require-full` | `false` | Fail the step (exit 3) when coverage is incomplete or findings were withheld. |
| `env-example` | `.env.example` | Repository-relative inventory that new environment variables are checked against. |
| `working-directory` | `.` | Repository directory inside the workspace. |
| `summary` | `true` | Write the Markdown report to the job summary. |

The `exit-code` output carries the CLI exit code (0, 1, or 3; 2 for input
or runtime errors). The step is advisory unless `fail-on` or
`require-full` is set.

## Output

- **Annotations:** high findings are errors, medium are warnings, low and
  uncertain findings are notices, each on the first head-side evidence
  line. GitHub shows annotations from the step on the pull request's
  Files changed tab.
- **Job summary:** a table of findings with details, next steps, and the
  scope and limits of the check.

Report text comes from the analyzed repository. Both outputs escape it, so
file contents cannot add workflow commands or Markdown markup.
