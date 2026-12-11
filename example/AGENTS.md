# Agent Guide — React Native example app

`example/` is the bare React Native demo (workspace
`bunny-stream-react-native-example`, built on `react-native-test-app`). It is
the primary dev loop for the library and a TestFlight / Firebase App
Distribution app for testers. The repository rules in the
[root AGENTS.md](../AGENTS.md) still apply.

## How it consumes the library

- Metro (`metro.config.js`) and TypeScript (`tsconfig.json`) resolve
  `@bunny.net/stream-react-native` to `../src` through the
  `bunny-stream-react-native-source` condition. TypeScript changes in the
  library hot-reload; native changes (`ios/`, `android/`, podspec, gradle)
  need a rebuild with `yarn example:ios` / `yarn example:android`.
- Import only from `@bunny.net/stream-react-native`, never from `../src/...`
  or `specs/`. The example must use the public API exactly as a consumer
  does; if a demo needs something that is not exported, that is a library
  API question, not an example workaround.

## Structure

- `src/features/<area>/` — one folder per demo area (`home`, `playback`,
  `live`, `upload`, `resume`, `settings`). New screens go here.
- `src/navigation/RootNavigator.tsx` registers every route;
  `src/navigation/types.ts` (`RootStackParamList`) types their params. Update
  both when adding a screen.
- Shared UI in `src/components/`, theme in `src/theme/`, persistence in
  `src/storage/` (AsyncStorage), helpers in `src/utils/` and `src/media/`.
  Reuse these before adding new primitives.
- Tests for example code live in the **root** `src/__tests__/example.*.test.ts(x)`
  and run with `yarn test` from the repository root.

## Credentials and configuration

- Defaults come from `@env` (`react-native-dotenv`, typed in
  `src/types/env.d.ts`) and can be overridden at runtime in Settings
  (`src/storage/settings.ts`). A blank access key is valid: playback-only mode.
- `.env` holds real keys and is ignored — do not read or print it. Variable
  names are in `.env.example`; add new variables there and to `env.d.ts`.
- Release builds set `BUNNY_EMBED_SECRETS=false` and bundle `.env.release`,
  which must stay empty of credentials (see `babel.config.js`).
- Never hard-code access keys, token auth keys, library IDs or video IDs.

## Versions and distribution

- `package.json` and `app.json` versions are synchronized from the library by
  `yarn example:version:sync`; do not edit them by hand. Build numbers live in
  the ignored `.distribution/` directory.
- `fastlane/`, `scripts/distribute-*`, and the `build:*:ipa|apk`, `distribute*`
  and `upload:*` scripts build and upload to TestFlight / Firebase. Do not run
  them unless the user explicitly asks. `yarn test:fastlane` and
  `yarn test:distribution` (repository root) test them without uploading.
- `ios/link_bunny_sdk.rb` patches CocoaPods/SPM integration and runs as part
  of `yarn ios`; keep it in sync with podspec changes.
- Example dependencies are excluded from Dependabot; use the `deps-upgrade`
  skill to update them.

## Verify

```bash
yarn example:typecheck            # from the repository root
yarn test                         # includes src/__tests__/example.*
yarn lint
```

For behavior changes, run the affected flow on a simulator/emulator
(`yarn example:ios`, `yarn example:android`) and say which platforms you ran.
Drive the simulator/emulator with the agemu MCP server (see "Drive a simulator
or emulator with agemu" in the `bunny-example-app` skill).
Camera and broadcasting need a physical device. User-visible example changes
get a `CHANGELOG.md` entry prefixed with `Example app:`.
