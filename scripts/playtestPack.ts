// Dev-only (BP-21): writes the playtest pack to docs/playtest/: PUZZLES_PER_TIER puzzles per tier
// at size PLAYTEST_SIZE, numbered in a shuffled order so the tier can't be guessed, one printable
// ASCII file per puzzle with its share code, and a separate answer key. Run from the repo root:
//
//   pnpm playtest:pack
//
// Seeds are fixed (`playtest-<tier>-<n>`, order seed `playtest-order`), so the same generator
// version always writes the same pack. docs/playtest/README.md is written by hand.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  GENERATOR_VERSION,
  buildBoard,
  createRng,
  encodeCode,
  generate,
  toAscii,
} from '../packages/engine/src/index.js';
import type { Generated, Tier } from '../packages/engine/src/index.js';

const PLAYTEST_SIZE = 8;
const PUZZLES_PER_TIER = 20;
const TIERS: readonly Tier[] = ['easy', 'medium', 'hard', 'expert'];
const ORDER_SEED = 'playtest-order';
const NUMBER_WIDTH = 2;
const PACK_DIR = fileURLToPath(new URL('../docs/playtest/', import.meta.url));
const PUZZLE_DIR = `${PACK_DIR}puzzles/`;

/** One generated playtest puzzle before it gets its public number. */
interface PackEntry {
  tier: Tier;
  generated: Generated;
  code: string;
}

function generateEntries(): PackEntry[] {
  const entries: PackEntry[] = [];
  for (const tier of TIERS) {
    for (let index = 1; index <= PUZZLES_PER_TIER; index++) {
      const seed = `playtest-${tier}-${index}`;
      const result = generate(seed, { size: PLAYTEST_SIZE, tier });
      if (!result.ok) {
        throw new Error(`playtestPack: ${seed} failed: ${result.error.message}`);
      }
      entries.push({ tier, generated: result.value, code: encodeCode(result.value.puzzle) });
    }
  }
  return entries;
}

function puzzleNumber(index: number): string {
  return String(index + 1).padStart(NUMBER_WIDTH, '0');
}

function puzzleSheet(number: string, entry: PackEntry): string {
  return [
    `Playtest puzzle ${number}  (${PLAYTEST_SIZE}x${PLAYTEST_SIZE})`,
    '',
    toAscii(buildBoard(entry.generated.puzzle)),
    '',
    `code: ${entry.code}`,
    `play: open the app at #/p/${entry.code}`,
    '',
  ].join('\n');
}

function answerKey(entries: readonly PackEntry[]): string {
  const rows = entries.map((entry, index) => {
    const { grade, seed, solution } = entry.generated;
    const keep = solution.map((kept) => (kept ? '1' : '0')).join('');
    return `| ${puzzleNumber(index)} | ${entry.tier} | ${grade.score} | ${grade.maxLevel} | ${entry.code} | ${seed} | ${keep} |`;
  });
  return [
    '# Playtest answer key',
    '',
    `Don't open this before you have finished the pack. Generator v${GENERATOR_VERSION}, size ${PLAYTEST_SIZE}.`,
    '`solution` has one character per piece in share-code order: `1` stays, `0` goes.',
    '',
    '| # | tier | score | max level | code | seed | solution |',
    '|---|---|---|---|---|---|---|',
    ...rows,
    '',
  ].join('\n');
}

const entries = createRng(ORDER_SEED).shuffle(generateEntries());
rmSync(PUZZLE_DIR, { recursive: true, force: true });
mkdirSync(PUZZLE_DIR, { recursive: true });
entries.forEach((entry, index) => {
  const number = puzzleNumber(index);
  writeFileSync(`${PUZZLE_DIR}${number}.txt`, puzzleSheet(number, entry));
});
writeFileSync(`${PACK_DIR}answer-key.md`, answerKey(entries));
writeFileSync(
  `${PACK_DIR}codes.txt`,
  `${entries.map((entry, index) => `${puzzleNumber(index)} ${entry.code}`).join('\n')}\n`,
);
process.stdout.write(`wrote ${entries.length} playtest puzzles to ${PACK_DIR}\n`);
