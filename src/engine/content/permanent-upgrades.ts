import type { PermanentUpgradeId } from './ids';
import type { PermanentUpgradeDef } from './types';

/**
 * Las permanentes se compran de la más barata a la más cara. Las de las eras tempranas y la
 * global aceleran el universo pero no suben cuánto elemento pesado hay al crunchear (la regla
 * del pico se adelanta en la misma proporción, o más); solo la de la Era estelar lo sube. Por
 * eso las Cunas estelares son las últimas y fuertes: son las que habilitan el planeta.
 */
export const PERMANENT_UPGRADES: Readonly<
  Record<PermanentUpgradeId, Readonly<PermanentUpgradeDef>>
> = {
  quantumFoam: {
    id: 'quantumFoam',
    cost: 2,
    effect: { type: 'eraMultiplier', era: 'quantum', factor: 3 },
  },
  cosmicInheritance: {
    id: 'cosmicInheritance',
    cost: 4,
    effect: { type: 'startingGenerators', generator: 'fluctuation', count: 10 },
  },
  primordialEchoes: {
    id: 'primordialEchoes',
    cost: 6,
    effect: { type: 'tapMultiplier', factor: 5 },
  },
  baryonSea: {
    id: 'baryonSea',
    cost: 10,
    effect: { type: 'eraMultiplier', era: 'nucleosynthesis', factor: 3 },
  },
  stellarNurseries: {
    id: 'stellarNurseries',
    cost: 60,
    effect: { type: 'eraMultiplier', era: 'stellar', factor: 10 },
  },
  eternalInflation: {
    id: 'eternalInflation',
    cost: 5,
    effect: { type: 'globalMultiplier', factor: 2 },
  },
  singularityResonance: {
    id: 'singularityResonance',
    cost: 30,
    effect: { type: 'singularityMultiplier', factor: 1.5 },
  },
  /** Sin el disco no hay planeta: un solo universo no alcanza para terminar el MVP. */
  protoplanetaryDisk: {
    id: 'protoplanetaryDisk',
    cost: 100,
    effect: { type: 'unlocksProject', project: 'rockyPlanet' },
  },
};
