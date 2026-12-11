'use strict';

/**
 * Expo config plugin: keep the generated Android sources consistent with the
 * package name in app.config.js.
 *
 * Runs after upstream's own plugins, so the files they generate are already on
 * disk by the time this rewrites them.
 */

const fs = require('node:fs');
const path = require('node:path');

const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const { rewriteSourcePackage, rewriteManifestPackage } = require('./package-rename.cjs');

const SOURCE_EXTENSIONS = new Set(['.kt', '.java']);

module.exports = function withPackageName(config) {
  const target = config.android?.package;
  if (!target) {
    throw new Error('with-package-name: android.package must be set');
  }

  config = withAndroidManifest(config, (cfg) => {
    rewriteManifestPackage(cfg.modResults, target);
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const root = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'java');
      for (const file of walk(root)) {
        const original = fs.readFileSync(file, 'utf8');
        const updated = rewriteSourcePackage(original, target);
        if (updated !== original) {
          fs.writeFileSync(file, updated, 'utf8');
        }
      }
      return cfg;
    },
  ]);

  return config;
};

function* walk(directory) {
  if (!fs.existsSync(directory)) {
    return;
  }
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      yield* walk(full);
    } else if (SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
      yield full;
    }
  }
}
