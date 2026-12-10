import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import type { Plugin } from 'vite';

const SW_TEMPLATE = resolve(import.meta.dirname, 'src/sw/sw.js');
const SW_FILE_NAME = 'sw.js';
/** Files the worker itself or the app never requests, so they are left out of the precache. */
const NOT_PRECACHED = [SW_FILE_NAME, 'icons/LICENSES.md', 'fonts/LICENSES.md', 'fonts/OFL.txt'];
const HASH_LENGTH = 12;

function listFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

/** The built files (relative to the output folder, `/`-separated) the service worker precaches. */
function precacheFiles(outDir: string): string[] {
  return listFiles(outDir)
    .map((path) => relative(outDir, path).split('\\').join('/'))
    .filter((file) => !NOT_PRECACHED.some((skipped) => file.startsWith(skipped)))
    .sort();
}

const URLS_PLACEHOLDER = '/* __PRECACHE_URLS__ */ []';
const HASH_PLACEHOLDER = "/* __BUILD_HASH__ */ 'dev'";

/**
 * Fills the service worker template with the precache list and the build hash. Throws when a
 * placeholder is missing (for example after the template was reformatted): a worker that
 * precaches nothing would ship silently and the app would not work offline.
 */
export function fillServiceWorker(template: string, urls: readonly string[], hash: string): string {
  for (const placeholder of [URLS_PLACEHOLDER, HASH_PLACEHOLDER]) {
    if (template.split(placeholder).length !== 2) {
      throw new Error(`pwaPlugin: expected exactly one ${placeholder} in src/sw/sw.js`);
    }
  }
  return template
    .replace(URLS_PLACEHOLDER, JSON.stringify(urls))
    .replace(HASH_PLACEHOLDER, `'${hash}'`);
}

/**
 * Writes `sw.js` after the build: the template in `src/sw/sw.js` with the list of built files and
 * a hash of their contents, so every build gets its own precache and old ones are dropped.
 */
export function pwaPlugin(): Plugin {
  let outDir = '';
  let base = '/';
  return {
    name: 'balloons-pwa',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      base = config.base;
    },
    closeBundle() {
      const files = precacheFiles(outDir);
      const hash = createHash('sha256');
      for (const file of files) {
        hash.update(file).update(readFileSync(join(outDir, file)));
      }
      const urls = files.map((file) => `${base}${file}`);
      const script = fillServiceWorker(
        readFileSync(SW_TEMPLATE, 'utf8'),
        urls,
        hash.digest('hex').slice(0, HASH_LENGTH),
      );
      writeFileSync(join(outDir, SW_FILE_NAME), script);
    },
  };
}
