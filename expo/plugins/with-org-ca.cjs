'use strict';

/**
 * Expo config plugin: trust the organisation CA for one domain.
 *
 * Upstream builds from a generated Android project (`expo prebuild`), so patching
 * generated files would be wiped on the next build and would break on every
 * upstream upgrade. A config plugin survives both.
 *
 * The plugin writes two files into the prebuilt project:
 *
 *   app/src/main/res/xml/network_security_config.xml  the trust anchors
 *   app/src/main/res/raw/<ca>.pem                     the CA itself
 *
 * and points <application android:networkSecurityConfig> at the first one.
 */

const fs = require('node:fs');
const path = require('node:path');

const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const {
  renderNetworkSecurityConfig,
  applyManifestNetworkSecurityConfig,
  caResourceName,
} = require('./org-ca.cjs');

/** @type {(config: object, options?: {domain?: string, caFile?: string, resourceName?: string}) => object} */
module.exports = function withOrgCA(config, options = {}) {
  const domain = options.domain ?? process.env.ORG_CA_DOMAIN;
  const caFile = options.caFile ?? path.join(__dirname, '..', 'certs', 'org-ca.pem');
  if (!domain) {
    throw new Error('with-org-ca: pass options.domain or set ORG_CA_DOMAIN');
  }
  const resource = options.resourceName ?? caResourceName(path.basename(caFile));

  config = withAndroidManifest(config, (cfg) => {
    applyManifestNetworkSecurityConfig(cfg.modResults, 'network_security_config');
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const projectRoot = cfg.modRequest.platformProjectRoot;
      const resRoot = path.join(projectRoot, 'app', 'src', 'main', 'res');

      const xmlDir = path.join(resRoot, 'xml');
      fs.mkdirSync(xmlDir, { recursive: true });
      fs.writeFileSync(
        path.join(xmlDir, 'network_security_config.xml'),
        renderNetworkSecurityConfig({ domain, caResource: resource }),
        'utf8',
      );

      const rawDir = path.join(resRoot, 'raw');
      fs.mkdirSync(rawDir, { recursive: true });
      fs.copyFileSync(caFile, path.join(rawDir, `${resource}.pem`));

      return cfg;
    },
  ]);

  return config;
};

