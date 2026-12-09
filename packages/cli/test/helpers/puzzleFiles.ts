import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Share code of the PLAN §3.3 5x5 example. */
export const EXAMPLE5_CODE = 'AQUFEBEAGACANCFCNDIt';

export const EXAMPLE5_PATH = fileURLToPath(new URL('../fixtures/example5.json', import.meta.url));

/** The example puzzle file as text. */
export function readExample5Text(): Promise<string> {
  return readFile(EXAMPLE5_PATH, 'utf8');
}

/** A 3x3 board of nine 1x1 pieces whose targets allow six solutions (the permutation matrices). */
export const NOT_UNIQUE_PUZZLE = {
  format: 'rect-count-puzzle',
  formatVersion: 1,
  size: 3,
  pieces: [
    [0, 0, 1, 1],
    [0, 1, 1, 1],
    [0, 2, 1, 1],
    [1, 0, 1, 1],
    [1, 1, 1, 1],
    [1, 2, 1, 1],
    [2, 0, 1, 1],
    [2, 1, 1, 1],
    [2, 2, 1, 1],
  ],
  rowTargets: [1, 1, 1],
  colTargets: [1, 1, 1],
};

/** The same board with targets that no choice of pieces can meet. */
export const NO_SOLUTION_PUZZLE = {
  ...NOT_UNIQUE_PUZZLE,
  rowTargets: [3, 0, 0],
  colTargets: [0, 0, 3],
};

/** Writes `text` to a fresh temporary file and returns its path. */
export async function writeTempFile(text: string): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'balloons-cli-'));
  const path = join(directory, 'puzzle.json');
  await writeFile(path, text);
  return path;
}

/** Pads valid JSON with trailing spaces until it is exactly `byteCount` bytes long. */
export function padToBytes(json: string, byteCount: number): string {
  return json.trimEnd().padEnd(byteCount, ' ');
}
