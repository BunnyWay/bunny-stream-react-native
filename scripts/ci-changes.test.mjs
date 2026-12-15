import assert from 'node:assert/strict';
import { test } from 'node:test';

import { classify, everything, GATED_JOBS, previousPushPassed } from './ci-changes.mjs';

const none = { android: false, ios: false, fastlane: false, js: false };

test('documentation, skills and Git settings need only the lint job', () => {
  assert.deepEqual(
    classify([
      '.gitignore',
      'README.md',
      'docs/guides/play-a-video.md',
      '.agents/skills/bunny-docs/SKILL.md',
      '.claude/settings.json',
    ]),
    none,
  );
});

test('llms.txt runs the JavaScript jobs because a Jest test reads it', () => {
  assert.deepEqual(classify(['llms.txt']), { ...none, js: true });
});

test('library sources and unknown files run the JavaScript jobs', () => {
  assert.deepEqual(classify(['src/player/BunnyStreamPlayer.tsx']), { ...none, js: true });
  assert.deepEqual(classify(['plugin/src/ios.ts']), { ...none, js: true });
  assert.deepEqual(classify(['some/new/file.txt']), { ...none, js: true });
});

test('native sources run only their platform', () => {
  assert.deepEqual(classify(['android/src/main/java/X.kt']), { ...none, android: true });
  assert.deepEqual(classify(['ios/BunnyStreamPlayerViewImpl.swift']), { ...none, ios: true });
  assert.deepEqual(classify(['BunnyStreamReactNative.podspec']), { ...none, ios: true });
  assert.deepEqual(classify(['example/ios/Podfile.lock']), { ...none, ios: true });
  assert.deepEqual(classify(['example/fastlane/Fastfile']), { ...none, fastlane: true });
  assert.deepEqual(classify(['example/Gemfile.lock']), { ...none, ios: true, fastlane: true });
});

test('codegen specs and native SDK pins run both platforms and JavaScript', () => {
  const both = { ...none, android: true, ios: true, js: true };
  assert.deepEqual(classify(['src/specs/NativeBunnyStreamApi.ts']), both);
  assert.deepEqual(classify(['native-sdk-baselines.json']), both);
});

test('dependencies, workflows and this script run everything', () => {
  for (const file of [
    'package.json',
    'yarn.lock',
    'example/package.json',
    '.github/workflows/ci.yml',
    '.github/actions/setup/action.yml',
    'scripts/ci-changes.mjs',
    '.nvmrc',
  ]) {
    assert.deepEqual(classify(['README.md', file]), everything(), file);
  }
});

const run = (name, conclusion, started_at = '2026-12-16T10:00:00Z') => ({
  name,
  status: 'completed',
  conclusion,
  started_at,
});

test('the previous push counts as passed when every gated job succeeded or was skipped', () => {
  const runs = GATED_JOBS.map((name, index) => run(name, index % 2 ? 'skipped' : 'success'));
  assert.equal(previousPushPassed([...runs, run('lint', 'failure')]), true);
});

test('a failed, cancelled, running or missing job requires checking the whole pull request', () => {
  const passed = GATED_JOBS.map((name) => run(name, 'success'));
  assert.equal(previousPushPassed([...passed.slice(1), run(GATED_JOBS[0], 'failure')]), false);
  assert.equal(previousPushPassed([...passed.slice(1), run(GATED_JOBS[0], 'cancelled')]), false);
  assert.equal(
    previousPushPassed([...passed.slice(1), { name: GATED_JOBS[0], status: 'in_progress' }]),
    false,
  );
  assert.equal(previousPushPassed(passed.slice(1)), false);
});

test('a rerun replaces the earlier result of the same job', () => {
  const passed = GATED_JOBS.map((name) => run(name, 'success'));
  const rerun = [...passed, run(GATED_JOBS[0], 'failure', '2026-12-16T09:00:00Z')];
  assert.equal(previousPushPassed(rerun), true);
  const failedRerun = [...passed, run(GATED_JOBS[0], 'failure', '2026-12-16T11:00:00Z')];
  assert.equal(previousPushPassed(failedRerun), false);
});
