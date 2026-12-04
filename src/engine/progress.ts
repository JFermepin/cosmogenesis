import { MILESTONES, MILESTONE_IDS, type EraId, type MilestoneId } from './content';
import { isConditionMet, updateUnlocks } from './conditions';
import type { GameState } from './state';

/** Registra los hitos cuya condición se cumple, en orden de contenido. Misma referencia si no hay nuevos. */
export function updateMilestones(state: GameState): GameState {
  const added = MILESTONE_IDS.filter(
    (id) => !state.milestones.includes(id) && isConditionMet(state, MILESTONES[id].condition),
  );
  return added.length === 0 ? state : { ...state, milestones: [...state.milestones, ...added] };
}

/**
 * Desbloqueos y después hitos (así un hito de tipo `eraUnlocked` ve la era recién abierta).
 * Es lo que corren `createInitialState`, `tick` y todas las acciones.
 */
export function updateProgress(state: GameState): GameState {
  return updateMilestones(updateUnlocks(state));
}

export interface ProgressEvents {
  eras: EraId[];
  milestones: MilestoneId[];
}

/**
 * Eras e hitos nuevos de `next` respecto de `prev`. Asume que `next` desciende de `prev`:
 * como esas listas solo crecen al final, lo nuevo es el sufijo.
 */
export function progressEvents(prev: GameState, next: GameState): ProgressEvents {
  return {
    eras: next.unlocked.eras.slice(prev.unlocked.eras.length),
    milestones: next.milestones.slice(prev.milestones.length),
  };
}
