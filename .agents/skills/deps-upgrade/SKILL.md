---
name: deps-upgrade
description: Upgrade core dependencies safely in coupled groups — React Native (root + example + example-expo), Expo SDK, the Bunny Stream iOS/Android native SDK baselines with their media3/Compose/Kotlin pins, Android/iOS toolchains, security fixes and resolutions, and dev tooling. Use when asked to bump, upgrade or update a dependency, fix a vulnerability or Dependabot alert, bump the Bunny native SDK, or act on a deps-audit report.
---

# Upgrade dependencies

Upgrade one **group** per change (and per PR) so a regression points at one
cause. Start from a clean working tree. If no audit exists, run the read-only
`deps-audit` skill first and confirm the group and target versions with the
user before editing.

General rules:

- Yarn 4: `yarn up <pkg>@<range>` is **project-wide** — it rewrites the range
  in every workspace that depends on the package (root, `example`,
  `example-expo`). Use it only when all workspaces must move together. To
  change one workspace, use `yarn add <pkg>@<range>` in the root (add `-D`
  for devDependencies) or `yarn workspace <name> add <pkg>@<range>`
  (`yarn example add ...`, `yarn example:expo add ...`). `yarn up -R <pkg>`
  refreshes transitive resolutions without touching manifests. Never
  hand-edit `yarn.lock`; finish with `yarn install` and make sure
  `yarn install --immutable` passes (CI uses it).
- Read the release notes / changelog of each major or minor upgrade and record
  breaking changes that affect this repository.
- Keep the [compatibility policy table](../../../CONTRIBUTING.md#compatibility-policy)
  current: update its "verified" column after an upgrade, and change a
  declared range or platform minimum only when the user approved that change.
- Consumer-visible changes (raised minimum RN/Expo/iOS/Android/Kotlin versions,
  new native SDK, changed peer ranges, security fixes in shipped
  dependencies) need a `CHANGELOG.md` entry under `[Unreleased]`.
  Dev-only bumps do not.
- Commit messages: `chore(deps): ...` (or `ci(deps)`, `build(deps)` to match
  history). Do not commit unless the user asks.

## A. React Native

Versions move together in **three** manifests: root `package.json`
(`react-native`, `react`, `@react-native/babel-preset`,
`@react-native/jest-preset`, `@react-native-community/cli`), `example/package.json`
(the same plus `@react-native/metro-config`, `@react-native/typescript-config`,
`@react-native-community/cli-platform-*`) and `example-expo/package.json`
(`react`, `react-native` — only to versions the Expo SDK supports).

1. Read the RN release notes and the
   [upgrade helper](https://react-native-community.github.io/upgrade-helper/)
   diff for the template; apply relevant native template changes to
   `example/ios` and `example/android` (Podfile, Gradle, `gradle.properties`).
2. Bump all three manifests; keep `react` and `@types/react` compatible.
   `yarn up react-native@<v> react@<v>` also moves `example-expo`, so do it
   only when the Expo SDK supports that version (group B); otherwise bump the
   root and `example` with `add` and leave `example-expo` to group B.
3. Check `react-native-test-app` and `react-native-monorepo-config`
   compatibility for `example/`.
4. Reinstall pods: `yarn example:ios` runs `link_bunny_sdk.rb` + `pod install`.
5. Run codegen (`yarn codegen`) and both example builds; new RN versions often
   change codegen or Fabric APIs used in `ios/*.mm` and Android views.
6. If the minimum supported RN changes, update `peerDependencies`, README,
   `docs/guides/getting-started.md` and `llms.txt`.

## B. Expo SDK (`example-expo`)

1. `cd example-expo && npx expo install expo@^<SDK> --fix` (aligns
   Expo-managed packages), then `npx expo install --check`.
2. Make sure the RN version it requires matches group A; upgrade them together
   if needed.
3. Check that the root `@expo/config-plugins` range (`dependencies`) covers the
   new SDK's config-plugins version and that `peerDependencies.expo` still
   holds; widen it deliberately (consumer-visible).
4. `yarn plugin:build && yarn test plugin && yarn example:expo prebuild`, then
   build and launch (`bunny-expo-plugin` skill). Update
   `docs/guides/expo.md` and the SDK version in CONTRIBUTING if mentioned.

## C. Bunny Stream native SDKs

`native-sdk-baselines.json` is the single pin. Bump one platform per change
when possible.

1. Read the upstream release notes between the old and new `ref`. List
   changes that affect the bridge: renamed/removed APIs, new minimum OS,
   Kotlin/AGP/compileSdk, media3 or Compose versions, behavior changes.
2. Update the platform entry: `ref`, `commit` (the tag's commit SHA,
   e.g. `git -C ../bunny-stream-ios rev-list -n 1 <tag>`), and for Android
   `mavenVersion`. Only public, released tags (the PR checklist requires it).
3. **Android coupled pins** in `android/build.gradle`: `androidx.media3:*` must
   equal the media3 version the SDK ships (mixed versions break playback);
   `compose-bom` must match the SDK's BOM; check the comments next to them and
   Kotlin in `android/gradle.properties` and `example/android/gradle.properties`.
   Read the SDK's own Gradle files / version catalog at the new tag.
4. **iOS**: the podspec reads the `ref` automatically; check the SDK's
   deployment target and Swift version against the podspec.
5. Verification against local checkouts: check out the new tag in the sibling
   checkouts (`../bunny-stream-ios`, `../bunny-stream-android`; ask before
   changing their HEAD) and run `yarn native-baselines:check`.
6. Adapt the bridge to API changes (see `bunny-native-change`), then build and
   run both examples: VOD, live, upload, broadcast where affected.
7. `CHANGELOG.md`: record old → new SDK versions and only the upstream changes
   this bridge exposes. If `NATIVE_SDK_GAP_REPORT.md` is affected, mention it
   to the user.

## D. Android / iOS toolchains

Kotlin, AGP, Gradle wrapper, NDK, `compileSdk`/`minSdk`, CocoaPods and Xcode
requirements follow React Native and the Bunny SDKs; do not move them ahead
of what those require. Keep `android/build.gradle` defaults, both
`gradle.properties` files and the README/`llms.txt` requirements consistent.
Dependabot ignores `media3` and `compose-bom` on purpose — upgrade them only
with group C.

## E. Security fixes and `resolutions`

1. Prefer upgrading the direct dependent that pulls the vulnerable package
   (`yarn why <pkg> -R`) over adding a resolution.
2. If a resolution is unavoidable, scope it to the vulnerable range
   (`"pkg@npm:^1.2.3": "^1.2.9"`, as existing entries do) and say why in the
   commit message.
3. Remove resolutions that the audit marked removable, then reinstall and
   re-run `yarn npm audit --all --recursive`.
4. Ruby: `cd example && bundle update --conservative <gem>`; keep the
   `Gemfile` constraints (they exclude known-broken CocoaPods/xcodeproj
   versions). Run `yarn test:fastlane`.

## F. Dev tooling

TypeScript, ESLint and plugins, Jest, `react-native-builder-bob`, release-it,
commitlint, lefthook, turbo: one family per change. After bob or TypeScript
upgrades, run `yarn prepare && yarn test:package`; after release-it upgrades,
`yarn test:release` and `yarn release --dry-run` only if the user agrees.

## Verify (every group)

```bash
yarn install --immutable        # lockfile is consistent
yarn typecheck && yarn lint && yarn test
yarn prepare && yarn test:package
yarn example:typecheck && yarn example:expo typecheck
yarn npm audit --all --recursive --severity high
```

Add for native-affecting groups: `yarn native-baselines:check`, both example
builds, `yarn example:expo prebuild`. Report what was upgraded (old → new),
breaking changes handled, checks passed/failed/not run, and native builds or
device tests still needed.
