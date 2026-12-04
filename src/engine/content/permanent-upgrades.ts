import type { PermanentUpgradeId } from './ids';
import type { PermanentUpgradeDef } from './types';

export const PERMANENT_UPGRADES: Readonly<
  Record<PermanentUpgradeId, Readonly<PermanentUpgradeDef>>
> = {
  quantumFoam: {
    id: 'quantumFoam',
    cost: 1,
    effect: { type: 'eraMultiplier', era: 'quantum', factor: 3 },
  },
  cosmicInheritance: {
    id: 'cosmicInheritance',
    cost: 3,
    effect: { type: 'startingGenerators', generator: 'fluctuation', count: 10 },
  },
  primordialEchoes: {
    id: 'primordialEchoes',
    cost: 3,
    effect: { type: 'tapMultiplier', factor: 5 },
  },
  baryonSea: {
    id: 'baryonSea',
    cost: 10,
    effect: { type: 'eraMultiplier', era: 'nucleosynthesis', factor: 3 },
  },
  stellarNurseries: {
    id: 'stellarNurseries',
    cost: 30,
    effect: { type: 'eraMultiplier', era: 'stellar', factor: 3 },
  },
  eternalInflation: {
    id: 'eternalInflation',
    cost: 60,
    effect: { type: 'globalMultiplier', factor: 2 },
  },
  singularityResonance: {
    id: 'singularityResonance',
    cost: 100,
    effect: { type: 'singularityMultiplier', factor: 1.5 },
  },
};
