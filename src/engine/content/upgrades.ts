import type { UpgradeId } from './ids';
import type { UpgradeDef } from './types';

export const UPGRADES: Readonly<Record<UpgradeId, Readonly<UpgradeDef>>> = {
  strongerFluctuations: {
    id: 'strongerFluctuations',
    era: 'quantum',
    cost: { resource: 'energy', amount: 100 },
    effect: { type: 'generatorMultiplier', generator: 'fluctuation', factor: 2 },
    unlock: { type: 'generatorAtLeast', generator: 'fluctuation', count: 5 },
  },
  vacuumResonance: {
    id: 'vacuumResonance',
    era: 'quantum',
    cost: { resource: 'energy', amount: 250 },
    effect: { type: 'tapMultiplier', factor: 3 },
    unlock: { type: 'resourceAtLeast', resource: 'energy', amount: 150 },
  },
  quarkCondensation: {
    id: 'quarkCondensation',
    era: 'quantum',
    cost: { resource: 'quark', amount: 100 },
    effect: { type: 'generatorMultiplier', generator: 'quarkField', factor: 2 },
    unlock: { type: 'generatorAtLeast', generator: 'quarkField', count: 5 },
  },
  gluonBinding: {
    id: 'gluonBinding',
    era: 'quantum',
    cost: { resource: 'hadron', amount: 50 },
    effect: { type: 'generatorMultiplier', generator: 'confinement', factor: 2 },
    unlock: { type: 'generatorAtLeast', generator: 'confinement', count: 5 },
  },
};
