import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import type { Plugin } from 'vite';

const SW_TEMPLATE = resolve(import.meta.dirname, 'src/sw/sw.js');
const SW_FILE_NAME = 'sw.js';
/** Daily puzzles are cached at runtime, never precached; the app never requests these notes. */
const NOT_PRECACHED = [SW_FILE_NAME, 'daily/', 'icons/LICENSES.md'];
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
      const script = readFileSync(SW_TEMPLATE, 'utf8')
        .replace('/* __PRECACHE_URLS__ */ []', JSON.stringify(urls))
        .replace("/* __BUILD_HASH__ */ 'dev'", `'${hash.digest('hex').slice(0, HASH_LENGTH)}'`);
      writeFileSync(join(outDir, SW_FILE_NAME), script);
    },
  };
}
