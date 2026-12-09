// The engine test tsconfig has no Node types; the TSDoc check needs them to resolve file paths.
/// <reference types="node" />
import { fileURLToPath } from 'node:url';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import * as api from '../src/index.js';

const INDEX_PATH = fileURLToPath(new URL('../src/index.ts', import.meta.url));
const ENGINE_DIR = fileURLToPath(new URL('..', import.meta.url));
const TSCONFIG_PATH = fileURLToPath(new URL('../tsconfig.json', import.meta.url));

/** Loads the engine program the same way `tsc` does, so symbols resolve as they do for consumers. */
function loadEngineProgram(): ts.Program {
  const config = ts.readConfigFile(TSCONFIG_PATH, (path) => ts.sys.readFile(path));
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, ENGINE_DIR);
  return ts.createProgram({ rootNames: parsed.fileNames, options: parsed.options });
}

/** Names of every export of `src/index.ts` (values and types) that has no TSDoc comment. */
function findUndocumentedExports(): string[] {
  const program = loadEngineProgram();
  const checker = program.getTypeChecker();
  const indexFile = program.getSourceFile(INDEX_PATH);
  if (!indexFile) {
    throw new Error('src/index.ts is not part of the engine program');
  }
  const moduleSymbol = checker.getSymbolAtLocation(indexFile);
  if (!moduleSymbol) {
    throw new Error('src/index.ts has no exports');
  }
  return checker
    .getExportsOfModule(moduleSymbol)
    .filter((exported) => {
      const original =
        exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
      return original.getDocumentationComment(checker).length === 0;
    })
    .map((exported) => exported.name)
    .sort();
}

describe('public API surface', () => {
  it('exports exactly the documented runtime values', () => {
    // A new export fails this test on purpose: add it to the README's API reference as well.
    expect(Object.keys(api).sort()).toMatchInlineSnapshot(`
      [
        "DAILY_EPOCH",
        "DAILY_SCHEDULE",
        "ENGINE_VERSION",
        "FORMAT_VERSION",
        "GENERATOR_VERSION",
        "LEVEL_WEIGHTS",
        "MAX_PUZZLE_JSON_BYTES",
        "Mark",
        "OFFERED",
        "PROFILES",
        "TIER_RULES",
        "addDays",
        "applyBatch",
        "applyMove",
        "buildBoard",
        "computeTargets",
        "countSolutions",
        "createRng",
        "dailyNumber",
        "dailyParams",
        "dailySeed",
        "daysBetween",
        "decodeCode",
        "emptyHistory",
        "encodeCode",
        "evaluate",
        "findMistakes",
        "generate",
        "grade",
        "gradeFromSteps",
        "isIsoDate",
        "isOffered",
        "isSolved",
        "neighbourPiece",
        "nextStep",
        "parsePuzzleFile",
        "pushBatch",
        "randomTiling",
        "redo",
        "resetBatch",
        "solveLogically",
        "tilingFromCells",
        "toAscii",
        "toPuzzleFile",
        "undo",
        "validatePuzzle",
        "weekdayOf",
      ]
    `);
  });

  it('gives every exported symbol (value or type) a TSDoc comment', () => {
    expect(findUndocumentedExports()).toEqual([]);
  });
});
