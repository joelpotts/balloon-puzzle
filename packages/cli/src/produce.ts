import { ENGINE_VERSION, buildBoard, encodeCode, toAscii, toPuzzleFile } from '@game/engine';
import type { Generated, PuzzleFile, PuzzleFileMeta } from '@game/engine';

/** A generated puzzle with its share code and puzzle file. */
export interface Produced {
  generated: Generated;
  code: string;
  file: PuzzleFile;
}

/** Turns a generator result into its share code and a puzzle file with full `meta`, plus `daily` for a daily puzzle. */
export function produce(generated: Generated, daily?: PuzzleFileMeta['daily']): Produced {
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
      ...(daily ? { daily } : {}),
    },
  });
  return { generated, code, file };
}

/** Header line, drawn board and share code of a produced puzzle (the `ascii` format). */
export function asciiBlock({ generated, code }: Produced): string {
  const { seed, generatorVersion, grade, attempts, puzzle } = generated;
  const header = `seed: ${seed}  generator: v${String(generatorVersion)}  tier: ${grade.tier}  score: ${String(grade.score)}  attempts: ${String(attempts)}`;
  return [header, toAscii(buildBoard(puzzle)), `code: ${code}`].join('\n');
}
