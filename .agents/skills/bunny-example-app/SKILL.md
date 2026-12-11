---
name: bunny-example-app
description: Add or change a demo in the example apps (example/ bare React Native, example-expo/ Expo) or verify a library change in them. Use when adding a screen, flow or setting to the example app, demonstrating a new SDK feature, fixing an example bug, or checking a library change on a simulator, emulator or device.
---

# Work on the example apps

Read the workspace rules first: [example/AGENTS.md](../../../example/AGENTS.md)
and [example-expo/AGENTS.md](../../../example-expo/AGENTS.md).

## Choose the app

- **`example/`** — full demo of every SDK area and the app testers install
  from TestFlight/Firebase. New feature demos go here.
- **`example-expo/`** — minimal consumer of the config plugin (list + VOD
  player). Change it only for plugin coverage or Expo-specific behavior.

## Add or change a demo in `example/`

1. Find the feature area in `example/src/features/` and read a neighboring
   screen to follow its patterns (components from `src/components/`, styles
   from `src/theme/`, `ScreenWrapper`, `ListStateView`, `StatusBanner`).
2. Use only public imports from `@bunny.net/stream-react-native`. Handle
   `BunnyResult` with its helpers (`fold`, `getOrNull`, `errorOrNull`) and show
   errors in the UI instead of swallowing them.
3. For a new screen: add the route to `RootStackParamList`
   (`src/navigation/types.ts`), register it in `RootNavigator.tsx`, and link
   it from the Home screen or the owning feature.
4. Settings that persist go through `src/storage/`; env defaults through
   `@env` + `.env.example` + `src/types/env.d.ts`. Respect playback-only mode:
   screens that need an access key must explain why when the key is blank
   instead of failing.
5. Add or update a root test `src/__tests__/example.<topic>.test.tsx` when the
   example contains logic (parsing, navigation params, error mapping, reset).

## Verify a library change in the apps

1. `yarn example:typecheck` (and `yarn prepare && yarn example:expo typecheck`
   when the public API changed).
2. JS-only library changes hot-reload in a running `yarn example:start`;
   native changes need `yarn example:ios` / `yarn example:android`.
3. Plugin or native setup changes: use the `bunny-expo-plugin` skill.
4. Run the affected flow. Playback needs a library ID and a playable video ID;
   management, upload and broadcast need an access key; camera and broadcast
   need a physical device. If the environment lacks credentials or a device,
   say so and list what the user should check manually instead of claiming
   the flow works.

## Finish

- `yarn lint && yarn test && yarn example:typecheck`.
- `CHANGELOG.md` entry prefixed `Example app:` for changes testers notice.
- Do not run Fastlane, distribution or upload commands unless asked.
