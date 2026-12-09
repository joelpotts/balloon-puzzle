import { Mark } from '@game/engine';
import type { Board, Step } from '@game/engine';

import { capitalize } from '../components/board/boardLabels';
import type { ThemeStrings } from '../themes/types';
import { assertNever } from '../util/assertNever';
import {
  consequence,
  decidedWord,
  joinWords,
  lineName,
  lineNames,
  lineTitle,
  listDetail,
  moreSquaresOf,
  numberDetail,
  piecesOf,
  squaresOf,
  weightInLine,
} from './phrases';
import type { Decision } from './phrases';

/** What every explanation reads from. */
interface Context {
  step: Step;
  board: Board;
  strings: ThemeStrings;
}

/** `detail.axis` of a band-sum step: 0 for rows, 1 for columns. */
const AXIS_ROW = 0;

/**
 * Turns a solver step into a plain-language explanation for the player, using the theme's
 * words and 1-based line numbers (PLAN §3.9 and the phrasing column of §4). Counts are in
 * squares (cells).
 */
export function explain(step: Step, board: Board, strings: ThemeStrings): string {
  const context: Context = { step, board, strings };
  switch (step.technique) {
    case 'line-empty-full':
      return explainEmptyFull(context);
    case 'line-saturation':
      return explainSaturation(context);
    case 'line-fit':
      return explainLineFit(context);
    case 'pair-subset':
      return explainPairSubset(context);
    case 'pair-overlap':
      return explainPairOverlap(context);
    case 'triple-window':
      return explainWindow(context);
    case 'band-sum':
      return explainBandSum(context);
    case 'contradiction':
      return explainContradiction(context);
    default:
      return assertNever(step.technique);
  }
}

function firstLine(step: Step): number {
  return step.lines[0] ?? 0;
}

function explainEmptyFull({ step, board, strings }: Context): string {
  const line = lineTitle(board, firstLine(step));
  const target = numberDetail(step, 'target');
  if (target === 0) {
    return `${line} needs 0 squares, so every ${strings.piece} in it must be ${strings.removed}.`;
  }
  return `${line} needs all ${squaresOf(target)}, so every ${strings.piece} in it must be ${strings.kept}.`;
}

function explainSaturation(context: Context): string {
  const { step, board, strings } = context;
  const line = lineTitle(board, firstLine(step));
  const { need, cap, kept } = {
    need: numberDetail(step, 'need'),
    cap: numberDetail(step, 'cap'),
    kept: numberDetail(step, 'kept'),
  };
  if (need === 0) {
    const reason =
      kept > 0
        ? `already has its ${squaresOf(numberDetail(step, 'target'))} from ${strings.kept} ${strings.pieces}`
        : 'needs no more squares';
    return `${line} ${reason}, so the rest must be ${strings.removed}.`;
  }
  if (need === cap) {
    return (
      `${line} needs ${moreSquaresOf(need)} and the undecided ${strings.pieces} cover exactly ` +
      `${need}, so they must all be ${strings.kept}.`
    );
  }
  return explainTooBig(context, need);
}

/** PLAN §4 T2: an undecided piece covers more of the line than the line still needs. */
function explainTooBig({ step, board, strings }: Context, need: number): string {
  const line = lineTitle(board, firstLine(step));
  const [first] = step.decisions;
  const weight = first === undefined ? 0 : weightInLine(board, first.piece, firstLine(step));
  const cover =
    step.decisions.length === 1
      ? `this ${strings.piece} covers ${weight} of them`
      : `${piecesOf(step.decisions.length, strings)} cover more than that`;
  return `${line} needs ${moreSquaresOf(need)}, but ${cover}, so ${pronounFor(step.decisions.length)} must be ${strings.removed}.`;
}

function pronounFor(count: number): string {
  return count === 1 ? 'it' : 'they';
}

/** "the balloon covering 2 squares" or "the balloons covering 1 or 2 squares". */
function pieceKind(decisions: readonly Decision[], lineId: number, context: Context): string {
  const { board, strings } = context;
  const weights = [...new Set(decisions.map(({ piece }) => weightInLine(board, piece, lineId)))];
  weights.sort((a, b) => a - b);
  const noun = decisions.length === 1 ? strings.piece : strings.pieces;
  return `the ${noun} covering ${weights.join(' or ')} ${weights.at(-1) === 1 ? 'square' : 'squares'}`;
}

/** The weights of the line's undecided pieces, from a one-line window's groups. */
function undecidedWeights(step: Step): number[] {
  const sizes = listDetail(step, 'groupSizes');
  const weights = listDetail(step, 'groupWeights');
  return sizes
    .flatMap((size, group) => Array.from({ length: size }, () => weights[group] ?? 0))
    .sort((a, b) => b - a);
}

/** PLAN §4 T2b: a single-line subset sum pins some pieces. */
function explainLineFit(context: Context): string {
  const { step, board, strings } = context;
  const lineId = firstLine(step);
  const needs = listDetail(step, 'needs')[0] ?? 0;
  const weights = undecidedWeights(step).map(String);
  const intro =
    `${lineTitle(board, lineId)} needs ${moreSquaresOf(needs)} from ${strings.pieces} ` +
    `covering ${joinWords(weights)} squares.`;
  const conclusions = [Mark.REMOVED, Mark.KEPT].flatMap((value) => {
    const decisions = step.decisions.filter((decision) => decision.value === value);
    return decisions.length === 0 ? [] : [fitSentence(decisions, needs, lineId, context)];
  });
  return [intro, ...conclusions].join(' ');
}

function fitSentence(
  decisions: readonly Decision[],
  need: number,
  lineId: number,
  context: Context,
): string {
  const value = decisions[0]?.value ?? Mark.REMOVED;
  const opening = value === Mark.REMOVED ? 'No way of making' : 'Every way of making';
  const kind = pieceKind(decisions, lineId, context);
  const word = decidedWord(value, context.strings);
  return `${opening} ${squaresOf(need)} uses ${kind}, so ${pronounFor(decisions.length)} must be ${word}.`;
}

/** The need of one line of a window step; `needs` lines up with `step.lines`. */
function needOf(step: Step, lineId: number): number {
  return listDetail(step, 'needs')[step.lines.indexOf(lineId)] ?? 0;
}

/** PLAN §4 T3: the undecided pieces of one line all sit in a parallel line too. */
function explainPairSubset({ step, board, strings }: Context): string {
  const subsetLine = numberDetail(step, 'subsetLine');
  const supersetLine = numberDetail(step, 'supersetLine');
  const inner = lineName(board, subsetLine);
  const outer = lineName(board, supersetLine);
  const difference = needOf(step, supersetLine) - needOf(step, subsetLine);
  const extra = listDetail(step, 'difference').length;
  const others =
    extra === 1 ? `the other ${strings.piece}` : `the other ${piecesOf(extra, strings)}`;
  return (
    `Every undecided ${strings.piece} in ${inner} is also in ${outer}. ` +
    `${capitalize(outer)} needs ${moreSquaresOf(needOf(step, supersetLine))} and ${inner} needs ` +
    `${needOf(step, subsetLine)}, so ${others} in ${outer} must cover exactly ` +
    `${squaresOf(difference)}. That means ${consequence(step.decisions, strings)}.`
  );
}

/** PLAN §4 T4: two lines share pieces; the closed-form bounds exist only for parallel lines. */
function explainPairOverlap(context: Context): string {
  const { step, board, strings } = context;
  if (!('kMax' in step.detail)) {
    return explainWindow(context);
  }
  const [lineA = 0, lineB = 0] = step.lines;
  const shared = piecesOf(listDetail(step, 'shared').length, strings);
  const kMin = numberDetail(step, 'kMin');
  const kMax = numberDetail(step, 'kMax');
  const bounds =
    kMin === kMax
      ? `exactly ${squaresOf(kMax)}`
      : `at least ${squaresOf(kMin)} and at most ${squaresOf(kMax)}`;
  return (
    `${lineTitle(board, lineA)} needs ${moreSquaresOf(needOf(step, lineA))} and ` +
    `${lineName(board, lineB)} needs ${needOf(step, lineB)}. The ${shared} they share can ` +
    `cover ${bounds} of that. So ${consequence(step.decisions, strings)}.`
  );
}

/** PLAN §4 T5 (and T4 for a row with a column): the counts of several lines only work out one way. */
function explainWindow({ step, board, strings }: Context): string {
  const lines = lineNames(board, step.lines);
  const needs = joinWords(step.lines.map((lineId) => String(needOf(step, lineId))));
  const undecided = listDetail(step, 'groupSizes').reduce((total, size) => total + size, 0);
  return (
    `Look at ${lines} together. They still need ${needs} squares from the ` +
    `${undecidedPieces(undecided, strings)} that touch them, and every way of doing that ends ` +
    `the same: ${consequence(step.decisions, strings)}.`
  );
}

function undecidedPieces(count: number, strings: ThemeStrings): string {
  return `${count} undecided ${count === 1 ? strings.piece : strings.pieces}`;
}

/** PLAN §4 T6: a band of consecutive rows or columns adds up to a known total. */
function explainBandSum({ step, strings }: Context): string {
  const kind = numberDetail(step, 'axis') === AXIS_ROW ? 'rows' : 'columns';
  const from = numberDetail(step, 'from') + 1;
  const to = numberDetail(step, 'to') + 1;
  const weights = [...new Set(listDetail(step, 'weights'))].sort((a, b) => a - b);
  return (
    `Taking ${kind} ${from} to ${to} together, they still need ` +
    `${squaresOf(numberDetail(step, 'remaining'))}. The undecided ${strings.pieces} in them ` +
    `cover ${weights.join(' or ')} of those squares each, and every way of adding up ends the ` +
    `same: ${consequence(step.decisions, strings)}.`
  );
}

/** PLAN §4 T7: assuming the opposite of the decision breaks a line. */
function explainContradiction({ step, board, strings }: Context): string {
  const assumed = step.assumption?.value ?? Mark.KEPT;
  const decided = step.decisions[0]?.value ?? Mark.REMOVED;
  const broken = lineName(board, numberDetail(step, 'brokenLine'));
  const chainLength = numberDetail(step, 'chainLength');
  const then = chainLength === 0 ? 'Then' : 'Then, following the simple steps from there,';
  return (
    `Suppose this ${strings.piece} were ${decidedWord(assumed, strings)}. ` +
    `${then} ${broken} could not reach its target. ` +
    `So it must be ${decidedWord(decided, strings)}.`
  );
}
