---
name: bunny-expo-plugin
description: Change, debug or verify the Expo config plugin (app.plugin.js → plugin/src) and its effect on generated native projects, using example-expo as the regression app. Use when touching plugin/src, adding a plugin option, changing native setup requirements (permissions, Gradle, Info.plist, Xcode phases, SPM), or when an Expo prebuild or dev build fails.
---

# Work on the Expo config plugin

The plugin is how Expo consumers get the native setup the bare React Native
docs describe by hand. Any native requirement added to the library (a
permission, Gradle flag, Info.plist key, framework embed) must also be applied
by the plugin, or Expo apps break after `prebuild`.

## Map

- `plugin/src/index.ts` — `withBunnyStream`, composes the mods.
- `plugin/src/types.ts` — `BunnyStreamPluginProps` (public options) and
  `resolvePluginProps` (defaults).
- `plugin/src/android.ts` — `AndroidManifest` (PiP, permissions),
  app/project `build.gradle` (desugaring, Kotlin), `gradle.properties`.
- `plugin/src/ios.ts` — `Info.plist` (permissions, background audio), the
  embed-frameworks phase for `GoogleInteractiveMediaAds.framework`.
- `plugin/src/spm.ts` — Xcode SPM UUID collision fix.
- `plugin/src/__tests__/plugin.test.ts` — unit tests (run by root `yarn test`).
- `app.plugin.js` loads the compiled `plugin/build`; never edit `plugin/build`.

## Rules

- Mods must be **idempotent**: running prebuild twice, or on a project that
  already has the setting, must not duplicate entries. Merge with existing
  values rather than overwrite them (see `mergeConfigChanges`).
- New options are optional with a safe default in `resolvePluginProps`;
  removing or renaming an option, or changing a default, is a breaking change
  for consumers (see the `bunny-api-review` skill).
- Keep `@expo/config-plugins` APIs within the range declared in the root
  `package.json` dependencies.
- The plugin and the bare RN setup must agree: when you change one, update
  README/`docs/guides/getting-started.md` (manual setup) and
  `docs/guides/expo.md` (plugin options), plus `llms.txt` requirements.

## Verify

```bash
yarn plugin:build
yarn test plugin                  # plugin unit tests
yarn typecheck && yarn lint
yarn example:expo prebuild        # expo prebuild --clean in example-expo
```

After prebuild, read the generated files and confirm each mod you touched:
`example-expo/ios/*/Info.plist`, the Xcode project build phases,
`example-expo/android/app/src/main/AndroidManifest.xml`,
`example-expo/android/app/build.gradle`, `example-expo/android/build.gradle`
and `gradle.properties`. Run prebuild a second time without `--clean`
(`cd example-expo && npx expo prebuild`) and check that nothing is duplicated.
When the change affects runtime, build and launch with
`yarn example:expo ios` / `yarn example:expo android`.

Never fix an Expo build by editing `example-expo/android` or `example-expo/ios`
directly; they are regenerated. Add a `CHANGELOG.md` entry for consumer-visible
plugin changes.
