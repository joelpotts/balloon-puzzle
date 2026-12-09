import { buildShareGraph } from '../shareGraph.js';
import type { SolverContext, Step, Technique } from '../types.js';
import { analyseWindow } from '../window.js';

/**
 * T5: the three-line window (weighted, like every window), e.g. two rows bridged by a column, or three adjacent rows that
 * share tall pieces. Only connected triples are tried. See PLAN.md §4 and §3.6.
 */
export const tripleWindow: Technique = {
  id: 'triple-window',
  level: 4,
  find: findTripleWindow,
};

function findTripleWindow(ctx: SolverContext): Step | null {
  const shares = buildShareGraph(ctx);
  const lineCount = shares.length;
  for (let a = 0; a < lineCount; a++) {
    for (let b = a + 1; b < lineCount; b++) {
      for (let c = b + 1; c < lineCount; c++) {
        if (!isConnected(shares, a, b, c)) {
          continue;
        }
        const step = buildStep(ctx, [a, b, c]);
        if (step) {
          return step;
        }
      }
    }
  }
  return null;
}

/** Three nodes are connected when at least two of their three edges exist. */
function isConnected(shares: boolean[][], a: number, b: number, c: number): boolean {
  const edgeCount = Number(shares[a]![b]) + Number(shares[a]![c]) + Number(shares[b]![c]);
  return edgeCount >= 2;
}

function buildStep(ctx: SolverContext, lines: number[]): Step | null {
  const window = analyseWindow(ctx, lines);
  if (!window || window.decisions.length === 0) {
    return null;
  }
  return {
    technique: 'triple-window',
    level: 4,
    lines,
    decisions: window.decisions,
    detail: window.detail,
  };
}
