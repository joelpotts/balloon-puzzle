import { buildBoard, countSolutions, decodeCode, encodeCode, generate, grade } from '@game/engine';
import type { Solution } from '@game/engine';

import type {
  AnalyseValue,
  EngineFailure,
  EngineOps,
  EngineReply,
  EngineRequest,
  GenerateValue,
} from './protocol';

/** Search nodes `analyse` may visit before the count is reported as unverified (PLAN §3.6). */
export const ANALYSE_NODE_LIMIT = 2_000_000;
/** Two solutions are enough to show a puzzle is not unique. */
const SOLUTION_LIMIT = 2;

type OpResult<T> = { ok: true; value: T } | { ok: false; error: EngineFailure };

/** A solution as a '0'/'1' string, '1' = kept. */
function solutionToString(solution: Solution): string {
  return solution.map((isKept) => (isKept ? '1' : '0')).join('');
}

function runGenerate(...[seed, params]: EngineOps['generate']['args']): OpResult<GenerateValue> {
  const result = generate(seed, params);
  if (!result.ok) {
    return result;
  }
  const { puzzle, solution, grade: puzzleGrade } = result.value;
  return {
    ok: true,
    value: { code: encodeCode(puzzle), solution: solutionToString(solution), grade: puzzleGrade },
  };
}

function runAnalyse(...[code]: EngineOps['analyse']['args']): OpResult<AnalyseValue> {
  const decoded = decodeCode(code);
  if (!decoded.ok) {
    return decoded;
  }
  const board = buildBoard(decoded.value);
  const { count, exhausted, solutions } = countSolutions(board, SOLUTION_LIMIT, {
    nodeLimit: ANALYSE_NODE_LIMIT,
  });
  const onlySolution = solutions[0];
  if (count !== 1 || !exhausted || onlySolution === undefined) {
    return { ok: true, value: { count, exhausted } };
  }
  return {
    ok: true,
    value: {
      count,
      exhausted,
      solution: solutionToString(onlySolution),
      grade: grade(board, { allowContradiction: true }),
    },
  };
}

/** Runs one request. Engine errors become `ok: false` replies; a bug in the engine throws. */
export function handleRequest(request: EngineRequest): EngineReply {
  const result =
    request.op === 'generate' ? runGenerate(...request.args) : runAnalyse(...request.args);
  return { id: request.id, ...result };
}
