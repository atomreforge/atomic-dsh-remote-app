// Renaming the package has to reach the generated sources, not just app.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { rewriteSourcePackage, rewriteManifestPackage } = require('../expo/plugins/package-rename.cjs');

const TARGET = 'net.atomreforge.atomicdshgo';

test('the package declaration moves to the new package', () => {
  const source = 'package io.github.liguobao.dshremote\n\nclass RemoteForegroundService\n';
  assert.equal(rewriteSourcePackage(source, TARGET), `package ${TARGET}\n\nclass RemoteForegroundService\n`);
});

test('imports of the old package move too, and nothing else is touched', () => {
  const source = [
    'package io.github.liguobao.dshremote',
    'import io.github.liguobao.dshremote.MainActivity',
    'import android.content.Intent',
    'val x = "io.github.liguobao.dshremote"',
    '',
  ].join('\n');
  const updated = rewriteSourcePackage(source, TARGET);
  assert.match(updated, new RegExp(`^import ${TARGET}\\.MainActivity$`, 'm'));
  assert.match(updated, /^import android\.content\.Intent$/m);
  // A string literal is data, not a declaration.
  assert.match(updated, /val x = "io\.github\.liguobao\.dshremote"/);
});

test('a manifest component named with the old package is rewritten', () => {
  const manifest = {
    manifest: {
      application: [
        {
          $: { 'android:name': '.MainApplication' },
          service: [{ $: { 'android:name': 'io.github.liguobao.dshremote.RemoteForegroundService' } }],
        },
      ],
    },
  };
  rewriteManifestPackage(manifest, TARGET);
  assert.equal(
    manifest.manifest.application[0].service[0].$['android:name'],
    `${TARGET}.RemoteForegroundService`,
  );
  assert.equal(manifest.manifest.application[0].$['android:name'], '.MainApplication');
});

test('an empty source is refused rather than silently passed through', () => {
  assert.throws(() => rewriteSourcePackage('', TARGET), /source text is required/);
});
