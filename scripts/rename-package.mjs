#!/usr/bin/env node
/**
 * Makes the generated Android project agree on one package name.
 *
 * Upstream's foreground-service plugin writes Kotlin with a hardcoded
 * `package io.github.liguobao.dshremote`, and that file refers to `R` and
 * `MainActivity` unqualified. Expo generates those in the package from
 * app.json, so once the package changes the build fails with "Unresolved
 * reference". Relying on config-plugin ordering to fix that proved unreliable,
 * so this runs as an explicit step after prebuild and verifies its own work.
 *
 *   node rename-package.mjs <android-project> <old-package> <new-package>
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const [projectRoot, oldPackage, newPackage] = process.argv.slice(2);
if (!projectRoot || !oldPackage || !newPackage) {
  console.error('usage: node rename-package.mjs <android-project> <old> <new>');
  process.exit(2);
}
if (oldPackage === newPackage) {
  console.log('package names are identical, nothing to do');
  process.exit(0);
}

const SOURCE_EXTENSIONS = new Set(['.kt', '.java', '.xml']);
const declaration = new RegExp('^[ \t]*package ' + escapeDots(oldPackage) + '\\b', 'gm');
const imports = new RegExp('^[ \t]*import ' + escapeDots(oldPackage) + '\\.', 'gm');

let rewritten = 0;
const leftover = [];

function escapeDots(value) {
  return value.replace(/\./g, '\\.');
}

function walk(directory) {
  if (!existsSync(directory)) return;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = join(directory, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!SOURCE_EXTENSIONS.has(extname(entry.name))) continue;

    const original = readFileSync(full, 'utf8');
    if (!original.includes(oldPackage)) continue;

    // Kotlin/Java carry declarations; XML carries fully qualified component
    // names such as android:name="io.github...RemoteForegroundService".
    const updated = extname(entry.name) === '.xml'
      ? original.split(oldPackage + '.').join(newPackage + '.')
      : original
          .replace(declaration, (line) => line.replace(oldPackage, newPackage))
          .replace(imports, (line) => line.replace(oldPackage, newPackage));

    if (updated !== original) {
      writeFileSync(full, updated, 'utf8');
      rewritten += 1;
      console.log('rewrote ' + full.slice(projectRoot.length + 1));
    }

    // Only declarations matter: a leftover `package` or `import` line means a
    // class that the manifest will not find at runtime.
    for (const line of updated.split(/\r?\n/)) {
      if (new RegExp('^[ \t]*(package|import) ' + escapeDots(oldPackage) + '\\b').test(line)) {
        leftover.push(full.slice(projectRoot.length + 1) + ': ' + line.trim());
      }
    }
  }
}

walk(join(projectRoot, 'app', 'src', 'main'));

console.log('files rewritten: ' + rewritten);
if (leftover.length > 0) {
  console.error('still references ' + oldPackage + ':');
  for (const line of leftover) console.error('  ' + line);
  process.exit(1);
}
console.log('every package declaration and import uses ' + newPackage);

