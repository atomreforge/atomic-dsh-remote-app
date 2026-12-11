// The org-CA plugin decides what goes into the APK, so it is tested directly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { renderNetworkSecurityConfig, applyManifestNetworkSecurityConfig, caResourceName } = require(
  '../expo/plugins/org-ca.cjs',
);

test('the config file anchors our CA and the system store', () => {
  const xml = renderNetworkSecurityConfig({ domain: 'as.example.net', caResource: 'org_ca' });
  assert.match(xml, /<domain includeSubdomains="true">as\.example\.net<\/domain>/);
  assert.match(xml, /<certificates src="@raw\/org_ca"\/>/);
  assert.match(xml, /<certificates src="system"\/>/);
  assert.match(xml, /<network-security-config>/);
});

test('the system store can be left out for a pinned-only build', () => {
  const xml = renderNetworkSecurityConfig({ domain: 'as.example.net', includeSystem: false });
  assert.doesNotMatch(xml, /src="system"/);
});

test('a domain is required and is escaped', () => {
  assert.throws(() => renderNetworkSecurityConfig({ domain: '' }), /domain is required/);
  const xml = renderNetworkSecurityConfig({ domain: 'a&b.example' });
  assert.match(xml, /a&amp;b\.example/);
});

test('the manifest points at the generated resource', () => {
  const manifest = {
    manifest: {
      application: [{ $: { 'android:label': '@string/app_name' }, activity: [] }],
    },
  };
  applyManifestNetworkSecurityConfig(manifest, 'network_security_config');
  assert.equal(
    manifest.manifest.application[0].$['android:networkSecurityConfig'],
    '@xml/network_security_config',
  );
  // Existing attributes survive.
  assert.equal(manifest.manifest.application[0].$['android:label'], '@string/app_name');
});

test('the manifest may hold a single application entry', () => {
  const manifest = { manifest: { application: { $: {} } } };
  applyManifestNetworkSecurityConfig(manifest);
  assert.equal(manifest.manifest.application.$['android:networkSecurityConfig'], '@xml/network_security_config');
});

test('a manifest without an application element is refused', () => {
  assert.throws(() => applyManifestNetworkSecurityConfig({ manifest: {} }), /no <application>/);
});

test('the raw resource name is an Android-safe identifier', () => {
  assert.equal(caResourceName('org-ca.pem'), 'org_ca');
  assert.equal(caResourceName('Atom-Reforge Root 2026.pem'), 'atom_reforge_root_2026');
});


