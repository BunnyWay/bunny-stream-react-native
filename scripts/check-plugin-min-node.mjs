// Runs the built Expo config plugin on the minimum Node.js version declared in
// engines.node. Consumers run the plugin in their own Node.js during
// `expo prebuild`, while this repository's tools need the newer version from
// .nvmrc, so this check loads only plugin/build and its runtime dependencies.
// Run `yarn plugin:build` first.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { engines } = require('../package.json');
const minimum = /^>=(\d+)(?:\.\d+){0,2}$/.exec(engines.node);
assert(minimum, `engines.node must have the form >=MAJOR[.MINOR[.PATCH]], got ${engines.node}`);
const running = Number(process.versions.node.split('.')[0]);
assert(
  running >= Number(minimum[1]),
  `Node.js ${process.version} is below engines.node ${engines.node}`,
);

const withBunnyStream = require('../app.plugin.js');
const { resolvePluginProps } = require('../plugin/build/types.js');
const android = require('../plugin/build/android.js');
const ios = require('../plugin/build/ios.js');

// The plugin registers its native modifications without running them.
const config = withBunnyStream({ name: 'min-node', slug: 'min-node' });
for (const mod of ['manifest', 'appBuildGradle', 'gradleProperties', 'projectBuildGradle']) {
  assert.equal(typeof config.mods?.android?.[mod], 'function', `android.${mod} is not registered`);
}
for (const mod of ['infoPlist', 'xcodeproj']) {
  assert.equal(typeof config.mods?.ios?.[mod], 'function', `ios.${mod} is not registered`);
}

// The modifications themselves, applied to minimal native files.
const props = resolvePluginProps({});
const appBuildGradle = android.ensureCoreLibraryDesugaring(
  'android {\n}\n\ndependencies {\n}\n',
  props.desugarJdkLibsVersion,
);
assert.match(appBuildGradle, /coreLibraryDesugaringEnabled true/);
assert.match(appBuildGradle, /desugar_jdk_libs:/);

const projectBuildGradle = android.ensureKotlinGradlePluginVersion(
  'buildscript {\n  dependencies {\n    classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:1.9.0")\n  }\n}\n',
  android.MIN_KOTLIN_VERSION,
);
assert(projectBuildGradle.includes(`kotlin-gradle-plugin:${android.MIN_KOTLIN_VERSION}`));

const infoPlist = {};
ios.applyBunnyStreamInfoPlist(infoPlist, props);
assert.equal(typeof infoPlist.NSCameraUsageDescription, 'string');
assert.deepEqual(infoPlist.UIBackgroundModes, ['audio']);

console.log(`Expo config plugin OK on Node.js ${process.version} (engines.node ${engines.node})`);
