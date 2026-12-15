---
name: fallow
description: Use the Fallow version pinned by this repository to find unused files, exports and dependencies, duplication, import cycles and complexity hotspots in the library, the Expo plugin and the example apps. Use when asked to find dead code, clean up after a refactor, explain a failing `fallow:dead-code` CI step, or check the code health of a change.
---

# Code health with Fallow

Run Fallow through the repository scripts or `node_modules/.bin/fallow`, never a
global install, so the result matches CI. If the binary is missing, run
`yarn install --immutable`. For commands and options beyond this page, read the
[skill bundled with the installed version](../../../node_modules/fallow/skills/fallow/SKILL.md).

## Commands

| Command | Use | In CI |
| --- | --- | --- |
| `yarn fallow:dead-code` | Unused files, exports, types and dependencies. Fails on findings. | Yes, in the lint job and in `yarn release:check` |
| `yarn fallow` | Health report: complexity, hotspots, refactoring targets. Report only. | No |
| `node_modules/.bin/fallow dead-code --production` | Code that only tests use. Advisory. | No |
| `node_modules/.bin/fallow dead-code --changed-since main` | Findings in the files the branch changed. | No |

The configuration is [`.fallowrc.jsonc`](../../../.fallowrc.jsonc). Every entry
there carries a comment explaining why it exists.

## Before acting on a finding

- **Public API.** `src/index.ts` and the `exports` of `package.json` are consumer
  contracts. An export without call sites in this repository can still be used
  by apps. Never remove a public export to satisfy Fallow; that is an API
  change, reviewed with the `bunny-api-review` skill.
- **Codegen specs.** `src/specs/**` exports are read by React Native codegen
  and the native layers, which Fallow cannot see. The config ignores them.
- **Expo plugin.** `app.plugin.js` loads the compiled `plugin/build`. The config
  declares `plugin/src/index.ts` as an entry point so the sources are traced.
- **Example apps.** `example/` and `example-expo/` are workspaces and are
  analyzed too. Root tests in `src/__tests__/example.*` import example code,
  sometimes through `jest.requireActual`, which Fallow does not trace.
- **Native code.** Fallow reads only JavaScript and TypeScript. It cannot tell
  whether Swift or Kotlin uses something.

## Fixing findings

1. Confirm the finding with `fallow dead-code --trace <file>:<export>` before
   deleting anything.
2. Delete code that nothing uses. Remove an `export` when only its own module
   uses the symbol.
3. Add an entry to `.fallowrc.jsonc` only for a consumer Fallow cannot trace
   (codegen, native code, `jest.requireActual`, a virtual module), with a
   comment naming that consumer. Never widen `ignorePatterns` or ignore a
   whole rule just to make the CI step pass.
4. Run `yarn fallow:dead-code`, `yarn typecheck`, `yarn lint` and `yarn test`.

The health report's refactoring targets and hotspots are advice without a
threshold. Acting on one is a design decision: propose it, do not include it
in an unrelated change.
