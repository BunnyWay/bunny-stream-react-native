import assert from 'node:assert/strict';
import { test } from 'node:test';

import { anchorsOf } from './check-docs.mjs';

test('heading anchors keep the text of inline code, as GitHub does', () => {
  const anchors = anchorsOf(
    [
      '## `MISSING_LIBRARY_ID` or `INVALID_LIBRARY_ID`',
      '## iOS fails on `spm_dependency` or a missing IMA framework',
      '### `src/specs/` — codegen contract (single source of truth)',
    ].join('\n'),
  );
  assert.deepEqual(
    [...anchors],
    [
      'missing_library_id-or-invalid_library_id',
      'ios-fails-on-spm_dependency-or-a-missing-ima-framework',
      'srcspecs--codegen-contract-single-source-of-truth',
    ],
  );
});

test('headings and HTML anchors inside code are ignored', () => {
  const anchors = anchorsOf(
    ['```md', '## Inside a fence', '```', 'Text with `<a id="inline">`.', '<a id="real"></a>'].join(
      '\n',
    ),
  );
  assert.deepEqual([...anchors], ['real']);
});

test('repeated headings get -1, -2 suffixes', () => {
  assert.deepEqual([...anchorsOf('## Setup\n## Setup\n## Setup')], ['setup', 'setup-1', 'setup-2']);
});
