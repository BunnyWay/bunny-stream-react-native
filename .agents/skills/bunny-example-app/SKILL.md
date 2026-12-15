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

### Drive a simulator or emulator with agemu

The repository configures the [agemu](https://github.com/piotr-graczyk-dev/agentic-emulator)
MCP server (`.mcp.json` for Claude Code, `.codex/config.toml` for Codex). Use
its tools (`boot`, `install`, `launch`, `ui_tree`, `tap`, `screenshot`, `logs`,
`crashes`, `reset`) to check a flow instead of asking the user to tap through
it. Without MCP, the same commands run as
`npx -y agentic-emulator@<version from .mcp.json> <command>`. agemu acts only
on devices named `agemu-*` and leaves the developer's own simulators and
emulators alone.

1. Create a device once and boot it: `agemu create --platform ios --name iphone`,
   then `agemu boot agemu-iphone` (Android: `--platform android --name pixel`,
   `agemu boot agemu-pixel`; the first Android boot prepares a baseline for
   7–8 minutes while `devices` reports `preparing`).
2. Debug builds load JS from Metro: keep `yarn example:start` running. Check
   first that port 8081 is not serving another project's Metro
   (`lsof -iTCP:8081 -sTCP:LISTEN`); if it is, start this one with
   `yarn example:start --port 8082`. On Android, map the app's port to Metro
   on the agemu emulator only (it is listed by `adb devices` as
   `emulator-5580` or similar):
   `adb -s <serial> reverse tcp:8081 tcp:<metro port>`.
   On iOS there is no port mapping: the simulator shares the Mac's network,
   and a debug build asks for the port compiled into it (`RCT_METRO_PORT`,
   8081 unless the build set another). With Metro on 8082, a build made for
   8081 loads the other project's bundle from 8081. Either build for the new
   port with `yarn example:ios --port 8082` (the CLI passes it to Xcode as
   `RCT_METRO_PORT`), or open the dev menu in the running app (⌘D, or
   **Device → Shake** in the Simulator) and set **Configure Bundler** to
   `localhost:8082`.
   After the app starts or reloads, check that this repository's Metro
   terminal logs the bundle request; if it stays silent, the app loaded JS
   from somewhere else.
3. Install and launch the app. The Android debug APK of `example/` is
   `example/android/app/build/outputs/apk/debug/app-debug.apk` (built by
   `yarn example:android`). The iOS debug build of `example/` is
   `ReactTestApp.app` under
   `~/Library/Developer/Xcode/DerivedData/BunnyStreamReactNativeExample-*/Build/Products/Debug-iphonesimulator/`
   (built by `yarn example:ios`). App IDs:

   | App | iOS bundle ID | Android package |
   | --- | --- | --- |
   | `example/` | `net.bunny.StreamSDKRNDemo` | `net.bunny.stream.reactnative.example` |
   | `example-expo/` | `net.bunny.StreamSDKRNExpoDemo` | `net.bunny.streamsdkrnexpodemo` |

4. Read the screen with `ui` / `ui_tree` (accessibility labels of the Home
   cards, e.g. `"Resume Settings, …"`, match with `tap --contains`), check
   `logs <app id> --since launch` and `crashes <app id>` after the flow, and
   `reset` before an unrelated check.

With no library configured, the Home cards show "Not configured" and open
Settings instead of their feature; that is the app's gate, not a failed tap.

If an Android `boot` fails after 3 minutes with
`mprotect failed: Permission denied` and `hvf is not enabled on this aarch64
host` in `~/.agemu/android/<name>.log`, check
`~/.android/avd/<name>.ini` before anything else: `avdmanager` writes
`target=android-0` for the `android-37.1` image (API level with a minor
version), and the emulator then runs without the hypervisor. Change it to
`target=android-37.1` and boot again. The error message's hint about a
sandboxed daemon is a separate cause; it applies only when the daemon was
started from an agent's sandboxed shell (then ask the user to run
`npx -y agentic-emulator@<version> daemon restart` in their own terminal).

The `example/` debug APK also embeds a JS bundle (`assets/main.android.jsbundle`)
and can start from it when Metro is unreachable. To test current JS, make
sure `adb reverse` targets the agemu emulator's serial and that the app
actually reloads from Metro, or rebuild the APK.

agemu starts devices in a lean mode with system services an app under test
usually does not need turned off. If playback, PiP or DRM behaves differently
than on a standard simulator or emulator, compare with
`AGEMU_IOS_LEAN=0` / `AGEMU_ANDROID_LEAN=0` set in the MCP server's `env`
(the Android setting applies only when a device's baseline is taken, so set
it before `create`) before reporting a library bug.

## Finish

- `yarn lint && yarn test && yarn example:typecheck`.
- `CHANGELOG.md` entry prefixed `Example app:` for changes testers notice.
- Do not run Fastlane, distribution or upload commands unless asked.
