// Decides which CI jobs a change needs, so a pull request push that touches
// only documentation does not rebuild the native code.
//
// Pushes to main, merge queue runs and manual runs check everything. For a
// pull request, the files compared are:
// - those changed since the previous push, when CI passed for that push
//   (every job succeeded or was skipped, which means an earlier push already
//   checked it);
// - otherwise, everything the pull request changes compared with its base.
// Writes `android`, `ios`, `fastlane` and `js` (true or false) to
// $GITHUB_OUTPUT and a short report to the job summary.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const AREAS = ['android', 'ios', 'fastlane', 'js'];

// The CI jobs whose results at the previous push decide whether this push can
// be compared with it. Keep in sync with the job IDs in .github/workflows/ci.yml.
export const GATED_JOBS = [
  'test',
  'build-library',
  'android-native',
  'ios-error-classification',
  'build-ios-example',
  'fastlane',
];

// Changes that can affect any job.
const EVERYTHING = [
  /^\.github\/(workflows|actions)\//,
  /^scripts\/ci-changes\.mjs$/,
  /^(example\/|example-expo\/)?package\.json$/,
  /^yarn\.lock$/,
  /^\.yarnrc\.yml$/,
  /^\.yarn\//,
  /^\.nvmrc$/,
];

// Codegen specs and the native SDK pins feed both native builds.
const ANDROID = [
  /^android\//,
  /^example\/android\//,
  /^src\/specs\//,
  /^native-sdk-baselines\.json$/,
];
const IOS = [
  /^ios\//,
  /^[^/]+\.podspec$/,
  /^example\/ios\//,
  /^example\/Gemfile(\.lock)?$/,
  /^src\/specs\//,
  /^native-sdk-baselines\.json$/,
  /^scripts\/test-ios-playback-errors\.sh$/,
  /^scripts\/playback-error-classifier\.test\.swift$/,
];
const FASTLANE = [
  /^example\/fastlane\//,
  /^example\/Gemfile(\.lock)?$/,
  /^example\/app\.json$/,
  /^scripts\/fastlane-distribution\.test\.rb$/,
];

// Files that no build or test reads. The lint job, which always runs, checks
// their links. llms.txt is not here: a Jest test reads it.
const DOCS_ONLY = [
  /\.md$/,
  /^docs\//,
  /^\.agents\//,
  /^\.claude\//,
  /^\.codex\//,
  /^\.github\/ISSUE_TEMPLATE\//,
  /^\.mcp\.json$/,
  /^\.gitignore$/,
  /^\.gitattributes$/,
  /^\.gitleaksignore$/,
  /^\.editorconfig$/,
  /^LICENSE$/,
];

const matches = (patterns, file) => patterns.some((pattern) => pattern.test(file));

/** The areas a list of changed files touches. Unknown files count as JavaScript. */
export function classify(files) {
  const areas = Object.fromEntries(AREAS.map((area) => [area, false]));
  for (const file of files) {
    if (matches(EVERYTHING, file)) return everything();
    const native = [
      ['android', ANDROID],
      ['ios', IOS],
      ['fastlane', FASTLANE],
    ].filter(([, patterns]) => matches(patterns, file));
    for (const [area] of native) areas[area] = true;
    // Specs and native SDK pins also change the TypeScript API and the package.
    const sharedWithJs = /^src\/specs\/|^native-sdk-baselines\.json$/.test(file);
    if ((native.length === 0 || sharedWithJs) && !matches(DOCS_ONLY, file)) areas.js = true;
  }
  return areas;
}

export function everything() {
  return Object.fromEntries(AREAS.map((area) => [area, true]));
}

/** Whether every gated job finished as success or skipped at a commit. */
export function previousPushPassed(checkRuns) {
  const runs = checkRuns.filter((run) => GATED_JOBS.includes(run.name));
  const latest = new Map();
  for (const run of runs) {
    const current = latest.get(run.name);
    if (!current || run.started_at > current.started_at) latest.set(run.name, run);
  }
  return (
    GATED_JOBS.every((name) => latest.has(name)) &&
    [...latest.values()].every(
      (run) => run.status === 'completed' && ['success', 'skipped'].includes(run.conclusion ?? ''),
    )
  );
}

function git(...args) {
  // stderr is piped so expected failures (a missing commit) stay out of the log.
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function commitExists(sha) {
  try {
    git('cat-file', '-e', `${sha}^{commit}`);
    return true;
  } catch {
    return false;
  }
}

function isAncestor(older, newer) {
  try {
    git('merge-base', '--is-ancestor', older, newer);
    return true;
  } catch {
    return false;
  }
}

async function checkRunsAt(sha, env) {
  const response = await fetch(
    `${env.GITHUB_API_URL}/repos/${env.GITHUB_REPOSITORY}/commits/${sha}/check-runs?per_page=100`,
    {
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${env.GITHUB_TOKEN}`,
      },
    },
  );
  if (!response.ok) throw new Error(`GitHub API returned HTTP ${response.status}`);
  return (await response.json()).check_runs;
}

async function decide(env) {
  if (env.EVENT_NAME !== 'pull_request') {
    return { areas: everything(), reason: `${env.EVENT_NAME} checks everything` };
  }
  const head = env.HEAD_SHA;
  const before = env.BEFORE_SHA;
  if (env.ACTION === 'synchronize' && before && commitExists(before) && isAncestor(before, head)) {
    try {
      if (previousPushPassed(await checkRunsAt(before, env))) {
        const files = git('diff', '--name-only', before, head).split('\n').filter(Boolean);
        return {
          areas: classify(files),
          files,
          reason: `changes since ${before.slice(0, 7)}, which passed CI`,
        };
      }
    } catch (error) {
      console.log(`Cannot read the checks of ${before}: ${error.message}`);
    }
  }
  const base = git('merge-base', env.BASE_SHA, head);
  const files = git('diff', '--name-only', base, head).split('\n').filter(Boolean);
  return { areas: classify(files), files, reason: 'all changes of the pull request' };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // A detection error must never skip a job: check everything instead.
  const {
    areas,
    files = [],
    reason,
  } = await decide(process.env).catch((error) => ({
    areas: everything(),
    reason: `detection failed (${error.message}), so everything is checked`,
  }));
  const lines = [
    `Compared: ${reason}.`,
    ...AREAS.map((area) => `- ${area}: ${areas[area] ? 'run' : 'skip'}`),
  ];
  if (files.length > 0) lines.push(`Changed files: ${files.length}`);
  console.log(lines.join('\n'));
  for (const file of files.slice(0, 50)) console.log(`  ${file}`);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      AREAS.map((area) => `${area}=${areas[area]}\n`).join(''),
    );
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `### Affected CI jobs\n\n${lines.join('\n')}\n`,
    );
  }
}
