/** What the player asked for on a piece: the main action or the other one (PLAN §6.4). */
export type PieceAction = 'primary' | 'secondary';

/** The action a long-press or right-click does when a tap or click does `action`. */
export function otherAction(action: PieceAction): PieceAction {
  return action === 'primary' ? 'secondary' : 'primary';
}
