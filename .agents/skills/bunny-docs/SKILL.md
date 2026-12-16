---
name: bunny-docs
description: Write or update documentation for a change to @bunny.net/stream-react-native — JSDoc, docs/guides, README, llms.txt and the CHANGELOG [Unreleased] entry — or audit the documentation against the code. Use when a change is visible to SDK users, when editing any guide, README or llms.txt, or when asked to check the docs for accuracy.
---

# Document the SDK

Every claim must match the code at the pinned native SDK versions, and every
snippet must type-check against the public API.

## 1. Find every place a change appears

| Change | Update |
| --- | --- |
| Public function, component, prop, event, type | JSDoc on the declaration; the task guide in `docs/guides/`; `llms.txt` when it lists that API |
| Platform-gated behavior | JSDoc of the owning file (existing pattern), the guide's platform notes, `docs/guides/troubleshooting.md` if users can hit it |
| Setup, requirements, permissions, Expo plugin options | `README.md`, `docs/guides/getting-started.md` or `expo.md`, `llms.txt` *Platform Requirements* |
| Error kinds, categories, results | `docs/guides/handle-errors.md`, `llms.txt` |
| Responsibilities, layers, invariants | `ARCHITECTURE.md` (and `AGENTS.md` if a rule changes) |
| New guide | `docs/guides/README.md` index, plus links from README and `llms.txt` |
| Anything SDK users notice | `CHANGELOG.md` under `## [Unreleased]` |

Before editing, search for every existing statement about the behavior so
documents do not contradict each other:
`grep -rn "<identifier or term>" README.md llms.txt docs ARCHITECTURE.md src --include=*.md --include=*.ts --include=*.tsx --include=*.txt`.

## 2. Rules per document

- **CHANGELOG.md** is hand-written and is the GitHub release notes. Add
  entries under `[Unreleased]` in `Added` / `Changed` / `Deprecated` /
  `Removed` / `Fixed` / `Security`. Write for app developers: what changes for
  their app, which platform, migration steps; mark breaking changes. Example
  app changes start with `Example app:`. Native SDK bumps record old and new
  versions and only the upstream changes this bridge exposes. CI, tests and
  internal refactors get no entry. Never add a dated version section — release
  tooling does that. Check with `yarn release:notes`.
- **llms.txt** is hand-written, shipped in the npm package, and read by AI
  tools in consumer projects. Keep it a compact cheat sheet of canonical,
  correct snippets and pitfalls; it is stale if it contradicts the code
  (for example, about what `initialize` accepts).
  `src/__tests__/llms.coverage.test.ts` requires every public runtime export,
  `BunnyStreamApi`/`BunnyStreamUpload` method, ref command, hook result field
  and component prop to be mentioned; it cannot detect wrong statements, so
  still check each claim.
- **docs/guides/** are task-oriented and use only public exports from
  `@bunny.net/stream-react-native`. They are not in the npm package (only
  `README.md`, `CHANGELOG.md` and `llms.txt` are); follow the existing
  relative link style and keep guide paths stable, because published READMEs
  link to them.
- **README.md** covers install, quick start and the feature/platform overview;
  details go to guides.
- English, present tense, "you". Name exact identifiers and error kinds as the
  code defines them. Before writing "always", "never" or "only", check both
  platform implementations.

## 3. Verify

1. Check each changed claim against the TypeScript **and** the iOS/Android
   implementations.
2. Type-check new or changed snippets: paste them into a temporary file in
   `example/src/` (it resolves the library from source), run
   `yarn example:typecheck`, then delete the file.
3. Check that relative links and anchors resolve.
4. `git diff --check`.

## Audit mode

When asked to audit rather than document a change, go through `llms.txt`,
`README.md` and the guides in index order. For each claim record whether the
code confirms it. Report a table of incorrect, outdated or missing statements
with file and line, the evidence (code location) and proposed wording. Do not
edit files when asked only for an audit.
