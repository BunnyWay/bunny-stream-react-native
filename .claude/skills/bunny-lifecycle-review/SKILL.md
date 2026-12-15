---
name: bunny-lifecycle-review
description: Review or test a change for resource leaks and races across the JavaScript, iOS and Android layers — listeners, subscriptions, observers, timers, Swift Tasks, coroutines, player ownership, view recycling and stale asynchronous results. Use when a change adds an await, a callback, an event subscription, a native observer, a Task or coroutine, a timer or a cache; when it touches source changes, remounts, unmounting, `resetLocalState`, uploads or the player singleton; or when a bug report mentions events after unmount, a wrong video playing, commands that act on the previous source, or memory growing over time.
---

Read `${CLAUDE_PROJECT_DIR}/.agents/skills/bunny-lifecycle-review/SKILL.md` and follow its workflow.
Use the request and these invocation arguments: `$ARGUMENTS`.
