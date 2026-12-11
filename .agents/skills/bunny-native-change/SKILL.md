---
name: bunny-native-change
description: Add or change a native bridge capability end to end — a Fabric component prop, event or command, or a TurboModule method — across src/specs, iOS (.mm + *Impl.swift), Android (Kotlin), the public TypeScript API, tests and docs. Use when a change touches src/specs/, ios/, android/, or exposes a native SDK feature to React Native.
---

# Change the native bridge

The codegen spec is the contract between JavaScript and both platforms. A
change that lands on one side only compiles and then breaks at runtime, so
every step below happens in the same change.

## 1. Plan against the contract

Read [ARCHITECTURE.md](../../../ARCHITECTURE.md), especially *Key invariants*
and *When changing things, remember*. Then decide:

- **Where it belongs.** Prop/event/command on a Fabric component
  (`src/specs/*NativeComponent.ts`) or a method on a TurboModule
  (`src/specs/Native*.ts`).
- **Does the native SDK expose it?** Check the pinned versions in
  [`native-sdk-baselines.json`](../../../native-sdk-baselines.json). Read the
  SDK source at that ref (sibling checkouts `../bunny-stream-ios` and
  `../bunny-stream-android` when present, otherwise the GitHub repository at
  the tag). Do not modify the SDK checkouts. If the feature needs a newer SDK,
  stop and use the `deps-upgrade` skill for the SDK bump first.
- **Platform parity.** If only one platform supports it, design the gated
  behavior (no-op, result error, or prop ignored) and document it in the
  owning file's JSDoc, as existing Android-only/iOS-only APIs do.
- **Public shape.** Complex values cross the boundary as validated JSON
  strings (see `serializeWatermark` in `BunnyStreamPlayer.tsx`). API and
  upload methods return `Promise<BunnyResult<T>>` and never reject: map native
  failures to a `BunnyError` with the right `BunnyErrorKind`.

## 2. Implement in this order

1. **Spec** in `src/specs/`. Use codegen-supported types only.
2. **iOS**: the `.mm` glue (props in `updateProps`, events through the
   generated emitter, commands in `handleCommand`) and the `*Impl.swift`
   implementation it delegates to. Shared configuration belongs in
   `BunnyStreamConfiguration.swift`.
3. **Android**: for components, the `View` + `ViewManager` in `view/`, and
   `state/BunnyStreamPlayerProps` when props are involved. Props accumulate and
   apply in `commitProps()`; commands go through `commands/CommandQueue` with a
   `GenerationToken`; events through `events/FabricEventEmitter.kt`. For
   TurboModules, the matching `module/*Module.kt` and `BunnyApiMappers`.
4. **Public TypeScript API** in `src/<area>/`: wrapper, types and JSDoc. Export
   new public symbols from `src/index.ts`.
5. **Codegen**: `yarn codegen` regenerates into `example/build/generated/codegen`.
   Check that the generated types match what the native code implements.

## 3. Test

- TypeScript: add or extend tests in `src/__tests__/`; existing suites mock
  the spec modules with `jest.mock('../specs/...')`, and shared render helpers
  live in `helpers.tsx`. `codegen-contract.typecheck.ts` guards the
  spec/public-type surface; `public-api.test.ts` guards the export list —
  update both deliberately. `llms.coverage.test.ts` fails until new exports,
  methods, props and ref commands are mentioned in `llms.txt`.
- Android logic that can run on the JVM (mappers, command queue, DRM policy,
  error classification): JUnit tests in `android/src/test/`. Run them with
  `yarn test:android` (this also compiles the library's Kotlin; CI runs it on
  every PR).
- iOS playback error classification: `yarn test:ios-errors` (macOS only).
- Runtime: build the example on **both** platforms (`yarn example:ios`,
  `yarn example:android`) and exercise the feature, ideally through a demo in
  `example/` (see the `bunny-example-app` skill). State which platforms,
  devices and simulators you actually ran; never claim a platform you did not
  build.

## 4. Document

Follow the `bunny-docs` skill: JSDoc, the matching `docs/guides/*` page,
README when setup or the feature list changes, `llms.txt`, and a
`CHANGELOG.md` entry under `[Unreleased]` that names platform differences.

## 5. Verify

```bash
yarn typecheck && yarn lint && yarn test
yarn prepare && yarn test:package
yarn example:typecheck
```

Report every check as passed, failed, or not run, and list the native builds
that were not exercised.
