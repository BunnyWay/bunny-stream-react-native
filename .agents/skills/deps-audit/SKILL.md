---
name: deps-audit
description: Read-only audit of dependency health across the library, example and example-expo workspaces, Android Gradle, CocoaPods/Ruby and GitHub Actions — security advisories, outdated core libraries, version drift between workspaces, stale resolutions and native SDK baselines. Use when asked to audit dependencies, check for vulnerabilities or Dependabot alerts, or decide what to upgrade next. Produces a report; changes nothing.
---

# Audit dependencies

This skill only reads and reports. To change versions, use the `deps-upgrade`
skill with the report as input. Do not edit manifests, lockfiles or
`resolutions`, and do not run `yarn up`, `pod update` or `bundle update`.

Dependabot covers only part of this repository on purpose (see
[`.github/dependabot.yml`](../../../.github/dependabot.yml)): an allow-list of
the library's React Native/build stack, `android/` Gradle (without
`androidx.media3:*` and `compose-bom`), and GitHub Actions. It skips
`example/**`, `example-expo/**`, the Bunny native SDKs, Ruby gems and most
tooling. The audit covers all of them.

## 1. Security

```bash
yarn npm audit --all --recursive --severity moderate      # all workspaces
yarn npm audit --all --recursive --environment production # what consumers install
```

- For each advisory, find who pulls the package in: `yarn why <package> -R`.
  Classify it as **shipped** (reachable from the library's `dependencies` —
  today only `@expo/config-plugins` — affects consumers), **dev/build only**,
  or **example only**.
- GitHub alerts, when `gh` is authenticated:
  `gh api repos/{owner}/{repo}/dependabot/alerts --paginate -q '.[] | select(.state=="open") | [.security_advisory.severity, .dependency.package.name, .dependency.manifest_path, .security_vulnerability.first_patched_version.identifier] | @tsv'`.
  If `gh` is unavailable or lacks access, say so.
- Ruby (`example/Gemfile.lock`, Fastlane/CocoaPods): use `bundle-audit` if it
  is installed; otherwise report the gem versions and note the gap.
- Note any secrets scanner findings only by file and rule, never by value.

## 2. Root `resolutions`

For each entry in the root `package.json` `resolutions`: identify the
advisory or bug it addresses (`git log -S'<entry>' -- package.json`), check
whether the dependents now request a fixed range on their own
(`yarn why <package> -R`, `yarn npm info <dependent> --fields dependencies`),
and mark it **still needed** or **removable**.

## 3. Core versions and drift

| Group | Where | Check |
| --- | --- | --- |
| React Native + React | root, `example/`, `example-expo/` `package.json` | Same `react-native` and `react` everywhere; `@react-native/*` presets and `@react-native-community/cli*` match the RN minor |
| Expo | `example-expo/package.json`, root `@expo/config-plugins` range | Expo SDK supports the RN version (`cd example-expo && npx expo install --check`); the `<60.0.0` upper bound still covers the current SDK |
| Bunny native SDKs | `native-sdk-baselines.json` | Latest releases: `gh release list -R BunnyWay/bunny-stream-ios -L 5` and `-R BunnyWay/bunny-stream-android` (or the tags on GitHub) |
| Android coupled pins | `android/build.gradle`, `android/gradle.properties`, `example/android/gradle.properties` | `media3` and `compose-bom` match what the pinned Android SDK ships; Kotlin, `compileSdk`, `minSdk`, NDK consistent with the SDK's requirements |
| iOS | podspec (iOS min version, Swift), `example/ios/Podfile.lock` | CocoaPods version, deployment target vs SDK requirement |
| Tooling | root devDependencies | Yarn 4 has no `yarn outdated`: compare installed versions with `yarn npm info <pkg> --fields version,dist-tags` for key tools (TypeScript, ESLint, Jest, bob, release-it, turbo, lefthook, commitlint) |
| CI | `.github/workflows/*`, `.github/actions/setup` | Action major versions, Node version vs `.nvmrc` |

Use `yarn info <package> -A` (installed versions in every workspace) and
`yarn why <package> -R` to read what is installed; do not trust a single
`package.json` range.

## 4. Report

Reply with:

1. **Security** table: severity, package, installed → fixed version, path
   (`yarn why`), shipped/dev/example, suggested action.
2. **Resolutions** table: entry, reason, still needed / removable.
3. **Outdated core** table: package or SDK, current, latest, upgrade type
   (patch/minor/major), coupled packages, risk notes (breaking changes from
   release notes when you read them).
4. **Drift** between workspaces.
5. **Recommended order** of upgrades, grouped the way `deps-upgrade` performs
   them, with what each needs (device testing, SDK checkouts, CHANGELOG entry).

State which commands could not run (no network, no `gh` auth, missing tools).
