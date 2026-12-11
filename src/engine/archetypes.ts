import {
  ARCHETYPES,
  ARCHETYPE_IDS,
  type ArchetypeCondition,
  type ArchetypeId,
  type ConstantId,
  type GeneratorId,
  type LevelRange,
} from './content';
import { D, type Decimal } from './decimal';
import type { GameState } from './state';

type Levels = Readonly<Record<ConstantId, number>>;

function matches(c: ArchetypeCondition, levels: Levels, unlocked: readonly ConstantId[]): boolean {
  if (c.levels) {
    for (const [id, range] of Object.entries(c.levels) as [ConstantId, LevelRange][]) {
      if (!unlocked.includes(id)) return false;
      const level = levels[id];
      if (range.min !== undefined && level < range.min) return false;
      if (range.max !== undefined && level > range.max) return false;
    }
  }
  if (c.allUnlockedAbsAtLeast !== undefined) {
    const min = c.allUnlockedAbsAtLeast;
    if (unlocked.length === 0) return false;
    if (!unlocked.every((id) => Math.abs(levels[id]) >= min)) return false;
  }
  return true;
}

/** El arquetipo que forman estos niveles (el de mayor prioridad), o null. */
export function archetypeFor(levels: Levels, unlocked: readonly ConstantId[]): ArchetypeId | null {
  return ARCHETYPE_IDS.find((id) => matches(ARCHETYPES[id].condition, levels, unlocked)) ?? null;
}

/** El arquetipo del universo actual (constantes activas). */
export function activeArchetype(state: GameState): ArchetypeId | null {
  return archetypeFor(state.prestige.constants.active, state.prestige.unlockedConstants);
}

/** El que formarían las constantes elegidas para el próximo universo (vista previa de la UI). */
export function pendingArchetype(state: GameState): ArchetypeId | null {
  return archetypeFor(state.prestige.constants.pending, state.prestige.unlockedConstants);
}

/** Factor del arquetipo activo para un efecto que no depende del generador; 1 si no aplica. */
export function archetypeFactor(
  state: GameState,
  type: 'globalMultiplier' | 'tapMultiplier' | 'offlineEfficiency',
): Decimal {
  const id = activeArchetype(state);
  if (id === null) return D(1);
  const effect = ARCHETYPES[id].effect;
  return effect.type === type ? D(effect.factor) : D(1);
}

/** Factor del arquetipo activo sobre la producción de un generador (global o específico). */
export function archetypeGeneratorFactor(state: GameState, generator: GeneratorId): Decimal {
  const id = activeArchetype(state);
  if (id === null) return D(1);
  const effect = ARCHETYPES[id].effect;
  if (effect.type === 'globalMultiplier') return D(effect.factor);
  if (effect.type === 'generatorMultiplier' && effect.generators.includes(generator)) {
    return D(effect.factor);
  }
  return D(1);
}

/** Registra el arquetipo activo como descubierto. Misma referencia si no hay nada nuevo. */
export function updateDiscoveries(state: GameState): GameState {
  const id = activeArchetype(state);
  const { discoveredArchetypes } = state.prestige;
  if (id === null || discoveredArchetypes.includes(id)) return state;
  return {
    ...state,
    prestige: { ...state.prestige, discoveredArchetypes: [...discoveredArchetypes, id] },
  };
}
