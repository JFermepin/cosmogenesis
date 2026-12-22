import { MILESTONES, MILESTONE_IDS, type EraId, type MilestoneId } from './content';
import { updateDiscoveries } from './archetypes';
import { isMilestoneConditionMet, updateUnlocks } from './conditions';
import type { GameState } from './state';

/** Registra los hitos cuya condición se cumple, en orden de contenido. Misma referencia si no hay nuevos. */
export function updateMilestones(state: GameState): GameState {
  const added = MILESTONE_IDS.filter(
    (id) =>
      !state.milestones.includes(id) && isMilestoneConditionMet(state, MILESTONES[id].condition),
  );
  return added.length === 0 ? state : { ...state, milestones: [...state.milestones, ...added] };
}

/**
 * Desbloqueos, arquetipos descubiertos e hitos, en ese orden: los hitos ven la era recién abierta
 * y el arquetipo recién descubierto.
 * Es lo que corren `createInitialState`, `tick` y todas las acciones.
 */
export function updateProgress(state: GameState): GameState {
  return updateMilestones(updateDiscoveries(updateUnlocks(state)));
}

export interface ProgressEvents {
  eras: EraId[];
  milestones: MilestoneId[];
}

/**
 * Eras e hitos de `next` que no estaban en `prev`, en el orden de `next`. Diferencia de
 * conjuntos (no sufijo) para que también sea correcta entre estados que no descienden uno
 * del otro (carga de guardado, Big Crunch).
 */
export function progressEvents(prev: GameState, next: GameState): ProgressEvents {
  return {
    eras: next.unlocked.eras.filter((id) => !prev.unlocked.eras.includes(id)),
    milestones: next.milestones.filter((id) => !prev.milestones.includes(id)),
  };
}
