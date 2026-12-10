// One source for visible answers and matching machine-readable FAQ facts.
export const marketingFaq = [
  ["What does NodeDots do?", "NodeDots traces a code change through the code, configuration, and tests it touches, and reports what has to change with it. Each finding cites the file and line it rests on, and anything it can't verify is listed as unknown."],
  ["What can I use today?", "The Pre-flight CLI (npx nodedots check) and the GitHub Action. Both are free and open source under Apache 2.0. Pull request impact reports, AI change verification, and automatic reviews are in early access."],
  ["Which languages and Git hosts?", "TypeScript and JavaScript repositories, on Node.js 22 or later. The CLI works with any Git repository; the Action runs in GitHub Actions."],
  ["Does it change or run my code?", "No. It reads Git history and source files. It doesn't execute your code, apply fixes, or install hooks."],
  ["How is my code handled?", "The CLI and the Action run on your machine or your CI runner, and nothing is uploaded. For the hosted reports in early access, data handling is described before you connect a repository."],
  ["Does it replace code review, tests, or my linter?", "No. It is advisory static analysis that checks the work around a change. Keep your tests and human review; NodeDots shows them where to look."],
] as const;
