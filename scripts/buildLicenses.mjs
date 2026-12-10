// Writes apps/web/public/licenses.txt (BP-34): the license of every package that ships in the web
// app's bundle, i.e. the runtime `dependencies` of @game/web and what they depend on in turn.
// Dev tools (Vite, Playwright, ...) are not shipped and are left out. Run by the web app's
// `dev` and `build` scripts; the output is generated, so it is not committed.
//
//   node scripts/buildLicenses.mjs
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const WEB = join(ROOT, 'apps/web');
const OUTPUT = join(WEB, 'public/licenses.txt');
const LICENSE_FILE_NAMES = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE', 'license'];
const SEPARATOR = `\n${'='.repeat(72)}\n`;

/** The directory of `name`, looked up from `fromDir` the way Node resolves packages. */
function findPackageDir(name, fromDir) {
  for (let dir = fromDir; dir !== dirname(dir); dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', name);
    if (existsSync(join(candidate, 'package.json'))) {
      return realpathSync(candidate);
    }
  }
  return null;
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** Every runtime package reachable from the web app's `dependencies`, by "name@version". */
function collectPackages() {
  const found = new Map();
  const queue = Object.keys(readJson(join(WEB, 'package.json')).dependencies ?? {}).map((name) => ({
    name,
    fromDir: WEB,
  }));
  while (queue.length > 0) {
    const { name, fromDir } = queue.shift();
    const dir = findPackageDir(name, fromDir);
    if (dir === null) {
      continue;
    }
    const manifest = readJson(join(dir, 'package.json'));
    const id = `${manifest.name}@${manifest.version}`;
    if (manifest.private || found.has(id)) {
      continue;
    }
    found.set(id, { manifest, dir });
    for (const dependency of Object.keys(manifest.dependencies ?? {})) {
      queue.push({ name: dependency, fromDir: dir });
    }
  }
  return [...found.entries()].sort(([a], [b]) => a.localeCompare(b, 'en'));
}

function licenseTextOf(dir) {
  const fileName = LICENSE_FILE_NAMES.find((candidate) => existsSync(join(dir, candidate)));
  return fileName === undefined
    ? '(no license file in the package)'
    : readFileSync(join(dir, fileName), 'utf8').trim();
}

function describe(id, { manifest, dir }) {
  const license = typeof manifest.license === 'string' ? manifest.license : 'see license text';
  return `${id}\nLicense: ${license}\n\n${licenseTextOf(dir)}`;
}

const header =
  'Open-source packages this app is built from, with their licenses. The list follows the\n' +
  'runtime dependencies of the app and theirs in turn, so it also names a few packages that\n' +
  'only run at build time.\n' +
  'Generated at build time by scripts/buildLicenses.mjs.\n';
const body = collectPackages().map(([id, entry]) => describe(id, entry));
// Self-hosted fonts are not npm packages, so their license text is added by hand (BP-42).
const fontLicense = readFileSync(join(WEB, 'public/fonts/OFL.txt'), 'utf8').trim();
body.push(
  `Space Grotesk 2.0.0 (font, apps/web/public/fonts/SpaceGrotesk-Variable.woff2)\nLicense: OFL-1.1\n\n${fontLicense}`,
);
mkdirSync(dirname(OUTPUT), { recursive: true });
writeFileSync(OUTPUT, `${header}${SEPARATOR}${body.join(SEPARATOR)}\n`);
