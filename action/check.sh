#!/usr/bin/env bash
# NodeDots Pre-flight for GitHub Actions.
#
# Pull requests: compares the checked-out merge commit with its first
# parent, which is exactly what merging would change. Pushes: compares the
# previous tip with the pushed commit. Inputs arrive as environment
# variables and are validated before use; none are evaluated as code.
set -euo pipefail

fail() { echo "::error title=NodeDots::$1"; exit 2; }

version="${NODEDOTS_VERSION:-0.2.0}"
fail_on="${NODEDOTS_FAIL_ON:-none}"
require_full="${NODEDOTS_REQUIRE_FULL:-false}"
env_example="${NODEDOTS_ENV_EXAMPLE:-}"
directory="${NODEDOTS_WORKING_DIRECTORY:-.}"
summary="${NODEDOTS_SUMMARY:-true}"
event="${NODEDOTS_EVENT:-}"

[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+([-.][0-9A-Za-z.-]+)?$ ]] || fail "version must be an exact version such as 0.2.0."
[[ "$fail_on" =~ ^(none|high|medium|low)$ ]] || fail "fail-on must be none, high, medium, or low."
[[ "$require_full" =~ ^(true|false)$ ]] || fail "require-full must be true or false."
[[ "$summary" =~ ^(true|false)$ ]] || fail "summary must be true or false."

cd "${GITHUB_WORKSPACE:-.}"
cd -- "$directory" || fail "working-directory does not exist."
git rev-parse --git-dir >/dev/null 2>&1 || fail "working-directory is not a Git checkout. Run actions/checkout first."

has_commit() { git cat-file -e "$1^{commit}" 2>/dev/null; }
fetch_commit() {
  # Fetch one commit by SHA (plus its parents up to the given depth).
  git fetch --no-tags --quiet --depth="$2" origin "$1" || fail "could not fetch $1 from origin."
}

head="$(git rev-parse HEAD)"
case "$event" in
  pull_request|pull_request_target)
    # actions/checkout checks out the merge commit at depth 1 by default;
    # its first parent is the base branch tip it was merged into.
    if ! git rev-parse -q --verify "HEAD^1" >/dev/null; then fetch_commit "$head" 2; fi
    git rev-parse -q --verify "HEAD^2" >/dev/null || fail "HEAD is not a pull request merge commit. Use the default actions/checkout ref."
    base="$(git rev-parse HEAD^1)"
    ;;
  push)
    base="${NODEDOTS_PUSH_BEFORE:-}"
    if [[ ! "$base" =~ ^[0-9a-f]{40}$ ]] || [[ "$base" =~ ^0+$ ]]; then
      echo "NodeDots: no previous commit for this push (new branch); nothing to compare."
      echo "exit-code=0" >> "${GITHUB_OUTPUT:-/dev/null}"
      exit 0
    fi
    has_commit "$base" || fetch_commit "$base" 1
    ;;
  *)
    fail "run on pull_request or push events."
    ;;
esac

if [[ -n "${NODEDOTS_CLI_PATH:-}" ]]; then
  # Local testing of an unpublished build.
  cli=(node "$NODEDOTS_CLI_PATH")
else
  cli=(npx --yes "nodedots@$version")
fi
args=(check --base "$base" --head "$head")
[[ -n "$env_example" ]] && args+=(--env-example "$env_example")

policy=(--fail-on "$fail_on")
[[ "$require_full" == "true" ]] && policy+=(--require-full)

if [[ "$summary" == "true" && -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  # Same policy as the run below, so the summary reports the real outcome;
  # that run alone decides the step result.
  "${cli[@]}" "${args[@]}" --format markdown "${policy[@]}" >> "$GITHUB_STEP_SUMMARY" || true
fi
set +e
"${cli[@]}" "${args[@]}" --format github "${policy[@]}"
code=$?
set -e
echo "exit-code=$code" >> "${GITHUB_OUTPUT:-/dev/null}"
exit "$code"
