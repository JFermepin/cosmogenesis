import type { ArchetypeId } from './ids';
import type { ArchetypeDef } from './types';

const NEAR_ZERO = { min: -1, max: 1 };

/**
 * Factores verificados con los perfiles `archetype:<id>` de `npm run balance` (planeta a 0,6–1,6×
 * el del perfil base). Prioridad: orden de ARCHETYPE_IDS.
 */
export const ARCHETYPES: Readonly<Record<ArchetypeId, Readonly<ArchetypeDef>>> = {
  /** Principio antrópico: las tres constantes cerca de sus valores reales. */
  fineTuned: {
    id: 'fineTuned',
    condition: { levels: { gravity: NEAR_ZERO, fineStructure: NEAR_ZERO, darkEnergy: NEAR_ZERO } },
    effect: { type: 'projectCost', project: 'rockyPlanet', factor: 0.5 },
  },
  extreme: {
    id: 'extreme',
    condition: { allUnlockedAbsAtLeast: 3 },
    effect: { type: 'globalMultiplier', factor: 1.5 },
  },
  greatCollapse: {
    id: 'greatCollapse',
    condition: { levels: { gravity: { min: 3 }, darkEnergy: { max: -2 } } },
    effect: { type: 'generatorMultiplier', generators: ['stellarCollapse'], factor: 2 },
  },
  fiery: {
    id: 'fiery',
    condition: { levels: { gravity: { min: 2 }, fineStructure: { min: 2 } } },
    effect: { type: 'generatorMultiplier', generators: ['supernova'], factor: 2 },
  },
  bigFreeze: {
    id: 'bigFreeze',
    condition: { levels: { darkEnergy: { min: 2 }, gravity: { max: -1 } } },
    effect: { type: 'offlineEfficiency', factor: 1.25 },
  },
  luminous: {
    id: 'luminous',
    condition: { levels: { fineStructure: { min: 2 }, darkEnergy: { min: 1 } } },
    effect: { type: 'tapMultiplier', factor: 3 },
  },
};
