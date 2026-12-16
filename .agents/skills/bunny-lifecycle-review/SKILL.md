---
name: bunny-lifecycle-review
description: Review or test a change for resource leaks and races across the JavaScript, iOS and Android layers — listeners, subscriptions, observers, timers, Swift Tasks, coroutines, player ownership, view recycling and stale asynchronous results. Use when a change adds an await, a callback, an event subscription, a native observer, a Task or coroutine, a timer or a cache; when it touches source changes, remounts, unmounting, `resetLocalState`, uploads or the player singleton; or when a bug report mentions events after unmount, a wrong video playing, commands that act on the previous source, or memory growing over time.
---

# Review lifecycle, leaks and races

Apps mount and unmount players for every screen, switch sources in lists and
reload JavaScript during development. Three failures pass unit tests and show
up in apps: a resource that outlives its view or module, an asynchronous
result applied to a source or view that no longer owns it, and an event sent
to the wrong component. This skill is the review checklist; the tests it
names reproduce each case.

Read [ARCHITECTURE.md](../../../ARCHITECTURE.md) first (*Key invariants*,
*iOS*, *Android*). The VOD player is a native singleton, so a single wrong
owner affects every screen.

## 1. Every resource has a release

For each resource a change creates, name the line that releases it and the
event that runs that line. A resource without one is a leak.

| Created | Released by |
| --- | --- |
| JS upload listener (`BunnyStreamUpload.addUploadListener`) | The returned function calls `subscription.remove()`. Apps call it on unmount. |
| JS effect with async work (`useBunnyImage`, `useResumePosition`) | The effect cleanup sets `cancelled = true`; results check the flag before setting state. |
| Android `PlayerEventListener` on the ExoPlayer | `detach()` removes the listener; `attach()` calls `detach()` first, so the listener never registers twice. |
| Android ownership of `DefaultBunnyPlayer` (`BunnyPlayerLease`) | `cleanup()` from `onDropViewInstance`; `acquire()` revokes the previous owner. |
| Android queued commands (`CommandQueue`) | `reset()` on source change and cleanup. |
| Android coroutines in a module scope | Upload jobs are tracked in `activeJobs` and cancelled by `cancelUpload` and `resetLocalState()` (which joins them). |
| iOS hosted SwiftUI view, PiP controller, live `recoveryTask` | `cleanup()` / `removeHostingController()`, called from `prepareForRecycle`. |
| iOS `Task` started from a view | Captures `[weak self]`, then checks the generation before touching state. |

Check in particular:

- **View recycling.** Fabric reuses native view instances. On iOS,
  `prepareForRecycle` runs `cleanup()` and resets the event emitter; on Android,
  `onDropViewInstance` runs `cleanup()`. New per-view state must be reset there,
  or the next mount inherits it.
- **Module teardown.** A module scope (`CoroutineScope(SupervisorJob() + ...)`)
  or a Swift `Task` not tied to a view lives as long as the module. Check what
  happens to work in flight when JavaScript reloads or `resetLocalState` runs,
  and whether the module cancels its scope when React Native invalidates it.
- **Caches and maps.** Maps keyed by upload ID or video ID (`activeJobs`,
  `lastEvents`, `ownedUploadLibraryIds`) must drop entries when the work ends
  and be cleared by `resetLocalState`. Never key a long-lived map by a view,
  callback or props object.
- **Closures.** A closure stored by the native SDK or a long-lived object must
  capture the view weakly (`[weak self]` in Swift, no view reference in a
  module-level Kotlin object).

## 2. Stale results never act on the new state

Every `await`, callback, `Task` or coroutine can finish after the source
changed, the view unmounted, or `initialize` ran again. The pattern used
throughout the bridge:

1. Capture a generation before starting the work: `GenerationToken.current()`
   on Android, `loadGeneration` on iOS.
2. Bump it on every source change and cleanup (`GenerationToken.bump()`,
   `loadGeneration += 1` in `removeHostingController`).
3. After the asynchronous step, compare before touching the player, emitting
   an event or changing state: `isActive(gen)` on Android,
   `guard let self, self.loadGeneration == generation, self.isMounted` on iOS,
   the `cancelled` flag in JavaScript effects.
4. Commands sent before the player is ready wait in `CommandQueue` and are
   dropped by `reset()` on a source change. They must never reach the next
   source.
5. Only the lease owner may install listeners on the singleton or receive its
   events. A view that lost the lease must stop emitting.

On the JavaScript side, `useBunnyStreamPlayer` resets its state when its
`sourceKey` argument changes (apps pass `sourceIdentityKey(source)`), and
`BunnyStreamPlayer` remounts the host view when `sourceIdentityKey` changes. A new piece of state that depends
on the source must follow the same reset.

`BunnyResult` methods never reject. A late result is still resolved; the
caller decides whether it is current. Do not add rejection to signal
cancellation.

## 3. Tests

Reproduce a race with controlled ordering: a deferred promise in Jest, or an
explicit generation bump in a JUnit test. Do not use sleeps. Start the old
work, invalidate it (change the source, unmount, bump, reset), complete the
old work, then assert that nothing changed and no event was emitted.

| Area | Existing tests |
| --- | --- |
| Hook state reset on source change | `src/__tests__/useBunnyStreamPlayer.reset.test.tsx` |
| Stable handler and control identities | `src/__tests__/useBunnyStreamPlayer.stability.test.tsx` |
| Hook event handling | `src/__tests__/useBunnyStreamPlayer.handlers.test.tsx` |
| Upload listener and results | `src/__tests__/upload.BunnyStreamUpload.test.ts` |
| Resume positions | `src/__tests__/useResumePosition.test.ts` |
| Generations, ownership, command queue (Android) | `android/src/test/.../GenerationTokenTest.kt`, `BunnyPlayerLeaseTest.kt`, `CommandQueueTest.kt` |

Run `yarn test` for JavaScript and `yarn test:android` for the Android unit
tests. iOS has no unit tests for the view lifecycle: verify on a simulator.

For behavior that only shows on a device or simulator (remount loops, list
recycling, background and foreground, PiP), use the example app with the
agemu flow from the [`bunny-example-app`](../bunny-example-app/SKILL.md)
skill: switch sources quickly, leave and reopen the player screen, then check
`logs` and `crashes` for events from the previous source. Say which platforms
you ran. When memory growth is the claim, measure it in Xcode Instruments or
the Android Studio profiler, and report the numbers.

## 4. Report

For each new resource: where it is created, where it is released, and the
event that releases it. For each new asynchronous step: which generation or
flag guards it. Then list the tests added or run, the platforms checked
manually, and what remains unverified.
