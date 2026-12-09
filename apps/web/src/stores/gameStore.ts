import { emptyHistory } from '@game/engine';
import type { Board, History, Marks, Solution } from '@game/engine';
import { defineStore } from 'pinia';
import { ref, shallowRef } from 'vue';

/** Where the current puzzle came from. */
export type GameSource = { kind: 'daily'; date: string } | { kind: 'code'; code: string };

export const useGameStore = defineStore('game', () => {
  const source = ref<GameSource | null>(null);
  const board = shallowRef<Board | null>(null);
  const marks = ref<Marks>([]);
  const history = shallowRef<History>(emptyHistory());
  /** Set by the worker when the puzzle is loaded; absent if the puzzle is not unique. */
  const solution = shallowRef<Solution | null>(null);
  const elapsedMs = ref(0);
  const timerRunning = ref(false);
  const hintsUsed = ref(0);
  const checksUsed = ref(0);
  const completedAt = ref<number | null>(null);

  // Getters (`evaluation`, `solved`) and actions (`load`, `act`, `undo`, ...) arrive with the play stories.
  return {
    source,
    board,
    marks,
    history,
    solution,
    elapsedMs,
    timerRunning,
    hintsUsed,
    checksUsed,
    completedAt,
  };
});
