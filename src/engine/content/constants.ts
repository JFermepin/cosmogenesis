import type { ConstantId } from './ids';
import type { ConstantDef } from './types';

/** Trade-offs del spec (sección 3.3). Nivel positivo: el primer efecto ayuda y el segundo cuesta. */
export const CONSTANTS: Readonly<Record<ConstantId, Readonly<ConstantDef>>> = {
  gravity: {
    id: 'gravity',
    unlockCost: 1,
    effects: [
      { type: 'generatorRate', generators: ['stellarCollapse', 'supernova'], perLevel: 1.25 },
      { type: 'generatorRate', generators: ['tripleAlpha', 'oxygenFusion'], perLevel: 0.85 },
    ],
  },
  fineStructure: {
    id: 'fineStructure',
    unlockCost: 5,
    effects: [
      { type: 'generatorRate', generators: ['tripleAlpha', 'oxygenFusion'], perLevel: 1.2 },
      { type: 'generatorCost', generators: ['recombination'], perLevel: 1.3 },
    ],
  },
  /** El beneficio (offline) recién se usa en la Fase 4; hasta entonces solo pesa su costo. */
  darkEnergy: {
    id: 'darkEnergy',
    unlockCost: 15,
    effects: [
      { type: 'offlineEfficiency', perLevel: 1.25 },
      { type: 'generatorRate', generators: ['gasCloud', 'stellarCollapse'], perLevel: 0.88 },
    ],
  },
};
