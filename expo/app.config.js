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

// Our identity: a different package name would force a reinstall, so it is opt-in.
if (process.env.ORG_PACKAGE) {
  expo.android = expo.android ?? {};
  expo.android.package = process.env.ORG_PACKAGE;
}
if (process.env.ORG_VERSION_CODE) {
  expo.android = expo.android ?? {};
  expo.android.versionCode = Number(process.env.ORG_VERSION_CODE);
}
if (process.env.ORG_APP_NAME) {
  expo.name = process.env.ORG_APP_NAME;
}

// Default server, so a fresh install already points at our deployment.
const defaultServer = process.env.DSH_REMOTE_DEFAULT_SERVER ?? '';
expo.extra = { ...(expo.extra ?? {}), dshRemoteDefaultServerUrl: defaultServer };

// The CA is only embedded when one is provided; without it the build trusts the
// system store alone, which is what a smoke build in CI should do.
if (process.env.ORG_CA_DOMAIN) {
  expo.plugins = [
    ...(expo.plugins ?? []),
    [
      './plugins/with-org-ca',
      {
        domain: process.env.ORG_CA_DOMAIN,
        caFile: process.env.ORG_CA_FILE ?? './certs/org-ca.pem',
      },
    ],
  ];
}

module.exports = { expo };
