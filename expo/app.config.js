'use strict';

/**
 * Expo config overlay for our repackaged client.
 *
 * Loaded instead of upstream's app.json: Expo prefers app.config.js when both
 * exist, and this file starts from upstream's values so a version bump upstream
 * keeps working without editing it.
 *
 * Everything the overlay changes is driven by environment variables, so the same
 * repository can produce a test build (system CAs, upstream package name) and a
 * production build (org CA, our package name).
 */

const upstream = require('./app.json');

const expo = structuredClone(upstream.expo);

// Our identity. A different package name means the APK is a different app: it
// cannot be installed over the official one, and uninstalling first is the only
// way to switch. Defaults live here so a plain build is already ours.
expo.android = expo.android ?? {};
expo.android.package = process.env.ORG_PACKAGE ?? 'net.atomreforge.atomicdshgo';
if (process.env.ORG_VERSION_CODE) {
  expo.android.versionCode = Number(process.env.ORG_VERSION_CODE);
}
expo.name = process.env.ORG_APP_NAME ?? expo.name;

// Default server, so a fresh install already points at our deployment.
const defaultServer = process.env.DSH_REMOTE_DEFAULT_SERVER ?? 'https://as.dev.atomreforge.net';
expo.extra = { ...(expo.extra ?? {}), dshRemoteDefaultServerUrl: defaultServer };

// Upstream's own plugins generate Kotlin sources with a hardcoded package; this
// keeps them consistent with the package we ship. Registered last on purpose.
expo.plugins = [...(expo.plugins ?? []), './plugins/with-package-name.cjs'];

// The organisation CA is committed (it is public), so every build trusts it.
// Set ORG_CA_DISABLE=1 to build against the system store alone.
if (process.env.ORG_CA_DISABLE !== '1') {
  expo.plugins = [
    ...(expo.plugins ?? []),
    [
      './plugins/with-org-ca.cjs',
      {
        domain: process.env.ORG_CA_DOMAIN ?? 'as.dev.atomreforge.net',
        caFile: process.env.ORG_CA_FILE ?? './certs/org-ca.pem',
      },
    ],
  ];
}

module.exports = { expo };



