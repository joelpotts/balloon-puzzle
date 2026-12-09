import { ENGINE_VERSION, encodeCode, toPuzzleFile } from '@game/engine';
import type { Generated, PuzzleFile } from '@game/engine';

/** A generated puzzle with its share code and puzzle file. */
export interface Produced {
  generated: Generated;
  code: string;
  file: PuzzleFile;
}

/** Turns a generator result into its share code and a puzzle file with full `meta`. */
export function produce(generated: Generated): Produced {
  const { puzzle, solution, grade } = generated;
  const code = encodeCode(puzzle);
  const file = toPuzzleFile({
    puzzle,
    solution,
    meta: {
      id: code,
      seed: generated.seed,
      generatorVersion: generated.generatorVersion,
      engineVersion: ENGINE_VERSION,
      ...(grade.tier !== 'unrated' ? { tier: grade.tier } : {}),
      score: grade.score,
      maxLevel: grade.maxLevel,
      techniques: grade.techniqueCounts,
    },
  });
  return { generated, code, file };
}
