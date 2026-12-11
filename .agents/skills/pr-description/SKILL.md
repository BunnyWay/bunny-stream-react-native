---
name: pr-description
description: Draft an English pull request title and description for the current branch from this repository's PR template (.github/PULL_REQUEST_TEMPLATE.md). Use when asked to write, draft or update a PR description or title.
---

# Pull request description

Draft a PR title and description for the current branch, always in English.
The structure comes only from
[`.github/PULL_REQUEST_TEMPLATE.md`](../../../.github/PULL_REQUEST_TEMPLATE.md):
read it every time, keep its headings in order, replace every HTML comment with
content, and leave no template comments in the output.

## Arguments

- Optional base branch (default `main`). If it does not resolve locally, ask
  for a valid ref; do not fetch.
- `--run-checks`: run the verification the change needs before filling in
  *Testing*. Without it, run nothing except the commitlint title check.

## 1. Collect context

```bash
git rev-parse --abbrev-ref HEAD
git log --no-merges --format='%h %s%n%b' BASE..HEAD
git diff --stat BASE...HEAD
git diff BASE...HEAD
git status --short
```

Stop if `BASE..HEAD` is empty. For large diffs read `--stat` first, then the
diff per area (`src/`, `ios/`, `android/`, `plugin/`, `example*/`, docs,
config). Uncommitted changes are not part of the PR: list them as a warning.

## 2. Title

Conventional Commit `type(scope): summary` — lowercase, imperative, no period,
at most 150 characters. Pick the type with the highest user impact across the
branch (`feat` > `fix` > `refactor`/`perf` > `docs`/`chore`/`ci`/`build`); add
`!` for breaking changes. Validate:
`printf '%s\n' '<title>' | yarn commitlint`.

## 3. Sections

- **Summary** — problem, change and effect for SDK users; bullets grouped by
  area. Mention issues only if they appear in commits or the branch name.
- **Type of Change** and **Affected Areas** — check the boxes the diff
  supports (e.g. `src/specs/` → *Codegen / spec files*; `example/` →
  *Example app*).
- **Testing** — check a box only for a command actually run in this session
  that passed. With `--run-checks`: `yarn typecheck`, `yarn lint`, `yarn test`
  for code; add `yarn prepare && yarn test:package` for exports or packaging,
  `yarn test:release` for changelog/release scripts,
  `yarn native-baselines:check` for SDK pins. Native builds and manual
  playback/upload/broadcast tests stay unchecked unless the user confirms
  them; say what remains to run.
- **Library User Impact** — public API, props, events, defaults, platform
  differences, minimum versions, migration steps. Write "None" for internal
  changes. Use the `bunny-api-review` skill when unsure.
- **AI Assistance** — leave both boxes unchecked: the AI box asserts that a
  human reviewed and understands the changes, which only the author can
  confirm. Add a warning asking the author to check the right box.
- **Checklist** — check items only when the diff shows them (`CHANGELOG.md`
  under `[Unreleased]`, docs, baselines pointing at a public tag). If an item
  clearly applies but is missing, tell the user.

## 4. Output

Reply in chat only; write no files. Give `**Title**` in a fenced `text` block,
then `**Description**` in one fenced `markdown` block (use a four-backtick
fence if it contains code blocks), then a short list of warnings: uncommitted
changes, missing changelog/docs/tests, unchecked verification. Never push,
create branches or PRs, or call `gh`.
