#!/usr/bin/env node
/**
 * Adds a release signing config to the generated Android project.
 *
 * Expo generates `app/build.gradle` without our keystore, and patching generated
 * files by hand is exactly the maintenance trap the config plugin avoids. This
 * script is idempotent: it rewrites a marker-delimited block, so re-running it
 * (or a prebuild regenerating the file) is safe.
 *
 * Without the secrets it leaves the project untouched and the build stays
 * unsigned — that is what a CI smoke build does.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.argv[2] ?? 'android';
const gradlePath = join(root, 'app', 'build.gradle');

const keystore = process.env.KEYSTORE_BASE64;
if (!keystore) {
  console.log('no keystore secret: leaving the build unsigned');
  process.exit(0);
}
if (!existsSync(gradlePath)) {
  console.error(`no build.gradle at ${gradlePath}`);
  process.exit(1);
}

const keystorePassword = requireEnv('KEYSTORE_PASSWORD');
const keyAlias = requireEnv('ORG_KEY_ALIAS') ?? requireEnv('KEY_ALIAS');
const keyPassword = process.env.KEY_PASSWORD ?? keystorePassword;

const block = `
// --- organisation signing (managed by inject-signing.mjs) ---
def orgKeystoreProperties = new Properties()
orgKeystoreProperties.load(new FileInputStream(rootProject.file("org-keystore.properties")))
android {
    signingConfigs {
        release {
            storeFile rootProject.file(orgKeystoreProperties['storeFile'])
            storePassword orgKeystoreProperties['storePassword']
            keyAlias orgKeystoreProperties['keyAlias']
            keyPassword orgKeystoreProperties['keyPassword']
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
        }
    }
}
// --- end organisation signing ---
`;

writeFileSync(
  join(root, 'org-keystore.properties'),
  [
    `storeFile=${process.env.ORG_KEYSTORE_FILE ?? 'org-release.keystore'}`,
    `storePassword=${keystorePassword}`,
    `keyAlias=${keyAlias}`,
    `keyPassword=${keyPassword}`,
    '',
  ].join('\n'),
  'utf8',
);
writeFileSync(join(root, process.env.ORG_KEYSTORE_FILE ?? 'org-release.keystore'), Buffer.from(keystore, 'base64'));

const original = readFileSync(gradlePath, 'utf8');
const marker = '// --- organisation signing (managed by inject-signing.mjs) ---';
const withoutPrevious = original.includes(marker)
  ? original.slice(0, original.indexOf(marker)) + original.slice(original.lastIndexOf('// --- end organisation signing ---') + '// --- end organisation signing ---'.length)
  : original;
writeFileSync(gradlePath, `${withoutPrevious.trimEnd()}\n${block}`, 'utf8');
console.log('signing config injected');

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`missing ${name}`);
    process.exit(1);
  }
  return value;
}
