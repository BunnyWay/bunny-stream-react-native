---
name: bunny-api-review
description: Review a change for public API, behavior or npm package compatibility of @bunny.net/stream-react-native — exports, types, props, events, defaults, BunnyResult contracts, platform requirements, package files and the Expo plugin options. Use when asked to review a PR, branch or local diff, or before a release.
---

# Review the public API

1. **Pick the comparison.** PR base, release tag (`git tag --sort=-v:refname`),
   or local edits (include staged, unstaged and relevant untracked files).
   State what you compared.
2. **Read the contracts**: [ARCHITECTURE.md](../../../ARCHITECTURE.md)
   (*Key invariants*) and
   [CONTRIBUTING.md](../../../CONTRIBUTING.md#api-and-compatibility).
3. **Trace from the boundary.** Start at `src/index.ts`, `package.json`
   (`exports`, `files`, `peerDependencies`, `dependencies`) and
   `plugin/src/types.ts`. For each changed symbol, check:
   - removed or renamed exports and types, narrowed parameter types, newly
     required props or options, changed defaults;
   - `BunnyResult` contract: methods still resolve and never reject; error
     kinds and `isTerminal` keep their meaning;
   - event names, payload fields and ordering; command names; player remount
     behavior (`sourceIdentityKey`);
   - platform behavior: a change on one platform only, or newly gated features;
   - minimum versions: React Native, iOS, Android API/`compileSdk`, Kotlin,
     Expo SDK, and the `@expo/config-plugins` range;
   - Expo plugin options and the native config they generate.
   Internal modules (`src/internal`, specs used only internally) are not
   public, but the three `Native*` specs **are** exported from `src/index.ts`.
4. **Check evidence.**
   - Package shape: `yarn prepare && yarn test:package`; for `files` changes
     also `npm pack --dry-run` and confirm every listed path exists.
   - Behavior: the relevant tests in `src/__tests__/`, `public-api.test.ts`,
     `codegen-contract.typecheck.ts`, and `plugin/src/__tests__/`.
   - Native: both platform implementations changed together (see the
     `bunny-native-change` skill).
5. **Docs and release notes.** A consumer-visible change needs JSDoc, the
   matching `docs/guides/*` page, `llms.txt` when it covers the topic, and a
   `CHANGELOG.md` entry under `[Unreleased]` with migration steps for breaking
   changes. Suggest the semver level: major for breaking, minor for additions,
   patch for fixes.

## Output

Lead with findings ordered by severity, each with file and line, the
compatibility class (breaking / behavior change / additive / internal), and a
concrete consumer usage that would break. Then list missing docs, tests or
changelog entries, and the checks as passed, failed or not run. Do not edit
files when asked only for a review.
