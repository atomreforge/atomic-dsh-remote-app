'use strict';

/**
 * Renaming the Android package is not just an app.json field.
 *
 * Upstream's own config plugin writes Kotlin sources (a foreground service) into
 * the old package directory with a hardcoded `package io.github.liguobao.dshremote`
 * declaration, and that file refers to `MainActivity` without a qualifier. Expo
 * generates `MainActivity` in the *new* package, so the reference no longer
 * resolves and the release build fails with "Unresolved reference".
 *
 * These helpers rewrite the declaration and the imports. Pure functions so the
 * mapping is testable without an Android toolchain.
 */

/** The package upstream hardcodes in its generated sources. */
const UPSTREAM_PACKAGE = 'io.github.liguobao.dshremote';

/** Rewrites package declarations and imports in one source file. */
function rewriteSourcePackage(text, target) {
  if (typeof text !== 'string' || text.length === 0) {
    throw new Error('source text is required');
  }
  const escaped = UPSTREAM_PACKAGE.replace(/\./g, '\\.');
  return text
    .replace(new RegExp(`^package ${escaped}\\b`, 'gm'), `package ${target}`)
    .replace(new RegExp(`^import ${escaped}\\.`, 'gm'), `import ${target}.`);
}

/** Rewrites fully qualified component names in an AndroidManifest object. */
function rewriteManifestPackage(manifest, target) {
  const application = findApplication(manifest);
  if (application === undefined) {
    return manifest;
  }
  for (const entry of [application, ...(application.activity ?? []), ...(application.service ?? [])]) {
    const attributes = entry?.$;
    if (attributes === undefined) {
      continue;
    }
    for (const key of Object.keys(attributes)) {
      const value = attributes[key];
      if (typeof value === 'string' && value.startsWith(`${UPSTREAM_PACKAGE}.`)) {
        attributes[key] = `${target}${value.slice(UPSTREAM_PACKAGE.length)}`;
      }
    }
  }
  return manifest;
}

/** True when the text still references the old package. */
function stillReferencesUpstream(text) {
  return text.includes(UPSTREAM_PACKAGE);
}

function findApplication(manifest) {
  const root = manifest?.manifest;
  if (!root) {
    return undefined;
  }
  const applications = Array.isArray(root.application) ? root.application : [root.application];
  return applications.find((entry) => entry !== undefined && entry !== null);
}

module.exports = {
  UPSTREAM_PACKAGE,
  rewriteSourcePackage,
  rewriteManifestPackage,
  stillReferencesUpstream,
};
