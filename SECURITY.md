# Security policy

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub:
**[Report a vulnerability](https://github.com/xukobong/nodedots/security/advisories/new)**
(the repository's Security tab → Report a vulnerability).

Only the maintainers can see the report. If that form isn't available, use
[nodedots.com/contact](https://nodedots.com/contact) to ask for a private
channel first, and don't send details until you have one.

Please include what is affected
(the CLI, the GitHub Action, the engine, or nodedots.com), steps to reproduce,
and the impact you expect.

Please don't open a public issue, pull request, or social post about a
vulnerability, and don't include credentials, customer data, or another
person's information in a report. Stop testing if you come across someone
else's data; don't download or keep it.

## What's in scope

- The `nodedots` npm package (Pre-flight CLI)
- The GitHub Action (`xukobong/nodedots`)
- The analysis engine in `packages/engine`
- nodedots.com

## Supported versions

Fixes go into the latest release of the `nodedots` package. Upgrade with
`npm install --global nodedots@latest`, or use `npx nodedots@latest`.

## What to expect

We'll acknowledge a report, keep you updated while we investigate, and credit
you in the advisory if you'd like. This policy isn't a bug-bounty program, a
legal safe harbor, or permission to test systems other than your own.

More on data handling: [nodedots.com/security](https://nodedots.com/security).
