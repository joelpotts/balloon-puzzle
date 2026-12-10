import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { describe, expect, it } from 'vitest';

const SRC_DIR = join(import.meta.dirname, '..');

/** Folders and files that may hold colour values: the themes and the token sheet. */
const EXEMPT = ['themes/', 'styles/tokens.css'];

/**
 * Files left out on purpose, as `path: reason`. Empty: every colour lives in tokens or themes.
 * Add an entry only with a reason a reviewer can check.
 */
const ALLOWLIST: Record<string, string> = {};

/** CSS named colours. `transparent`, `currentColor` and system keywords are allowed. */
const NAMED_COLOURS = new Set(
  (
    'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet ' +
    'brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan ' +
    'darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta ' +
    'darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue ' +
    'darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey ' +
    'dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray ' +
    'green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush ' +
    'lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray ' +
    'lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray ' +
    'lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon ' +
    'mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue ' +
    'mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin ' +
    'navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen ' +
    'paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple ' +
    'rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna ' +
    'silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle ' +
    'tomato turquoise violet wheat white whitesmoke yellow yellowgreen'
  ).split(' '),
);

const HEX_COLOUR = /#[0-9a-f]{3,8}\b/i;
const COLOUR_FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i;

function listFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

/** The CSS text of a file: every `<style>` block of a `.vue` file, or the whole `.css` file. */
function cssBlocks(path: string, source: string): string[] {
  if (path.endsWith('.css')) {
    return [source];
  }
  return [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1] ?? '');
}

/** The value of every static `style="..."` attribute in a `.vue` template. */
function styleAttributes(path: string, source: string): string[] {
  if (!path.endsWith('.vue')) {
    return [];
  }
  const template = source.replace(/<style\b[\s\S]*?<\/style>/g, '');
  return [...template.matchAll(/(?<![:@\w-])style\s*=\s*"([^"]*)"/g)].map(
    (match) => match[1] ?? '',
  );
}

/** Words in a declaration value that name a colour, ignoring strings, `var(...)` and `url(...)`. */
function namedColoursIn(value: string): string[] {
  const bare = value.replace(/(['"]).*?\1/g, '').replace(/\b(?:var|url)\([^)]*\)/g, '');
  const words = bare.match(/(?<![\w.#-])[a-z]+(?![\w-])/gi) ?? [];
  return words.filter((word) => NAMED_COLOURS.has(word.toLowerCase()));
}

/** Problems found in one piece of CSS, as readable strings. */
function findColours(css: string): string[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const problems: string[] = [];
  for (const [, property, value = ''] of text.matchAll(/([\w-]+)\s*:\s*([^;{}]+)/g)) {
    if (HEX_COLOUR.test(value) || COLOUR_FUNCTION.test(value)) {
      problems.push(`${property}: ${value.trim()}`);
    }
    for (const name of namedColoursIn(value)) {
      problems.push(`${property}: ${name}`);
    }
  }
  return problems;
}

function isExempt(file: string): boolean {
  return EXEMPT.some((prefix) => file.startsWith(prefix)) || file in ALLOWLIST;
}

describe('findColours', () => {
  it('finds hex, functional and named colours', () => {
    expect(findColours('a { color: #fff; }')).toHaveLength(1);
    expect(findColours('a { background: rgb(0 0 0 / 50%); }')).toHaveLength(1);
    expect(findColours('a { border: 2px solid red; }')).toHaveLength(1);
  });

  it('accepts tokens, keywords, classes and font names', () => {
    expect(findColours('a { color: var(--color-ink); background: transparent; }')).toEqual([]);
    expect(
      findColours('.red-card { font-family: "Gold", system-ui; border: var(--border); }'),
    ).toEqual([]);
    expect(findColours('a { outline: 3px solid currentColor; }')).toEqual([]);
  });
});

describe('no hard-coded colours', () => {
  const files = listFiles(SRC_DIR)
    .filter((path) => path.endsWith('.vue') || path.endsWith('.css'))
    .map((path) => ({ path, file: relative(SRC_DIR, path).split(sep).join('/') }))
    .filter(({ file }) => !isExempt(file));

  it('checks some files', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it.each(files.map(({ file }) => file))('%s uses tokens only', (file) => {
    const path = join(SRC_DIR, file);
    const source = readFileSync(path, 'utf8');
    const found = [...cssBlocks(path, source), ...styleAttributes(path, source)].flatMap(
      findColours,
    );

    expect(found).toEqual([]);
  });
});
