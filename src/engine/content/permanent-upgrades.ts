import { GENERATOR_SCALE } from './balance';
import type { PermanentUpgradeId } from './ids';
import type { PermanentUpgradeDef } from './types';

/**
 * Costos ajustados con el simulador de balance (`npm run balance`). Su política compra siempre la más
 * barata que alcance, así que el orden de los costos es el orden de compra del jugador simulado.
 * Con el perfil base cada Big Crunch compra algo:
 * 1º espuma cuántica, inflación eterna y mar de bariones; 2º cunas estelares; 3º resonancia;
 * 4º herencia cósmica; 5º ecos primordiales y el disco protoplanetario. El disco es lo más
 * caro: con él el perfil base necesita varios crunches antes del planeta (ver el reporte).
 * El mar de bariones acorta mucho el universo pero baja un poco la ganancia (con la regla del
 * pico del simulador se crunchea antes); las cunas y la resonancia la suben.
 */
export const PERMANENT_UPGRADES: Readonly<
  Record<PermanentUpgradeId, Readonly<PermanentUpgradeDef>>
> = {
  quantumFoam: {
    id: 'quantumFoam',
    cost: 3,
    effect: { type: 'eraMultiplier', era: 'quantum', factor: 3 },
  },
  cosmicInheritance: {
    id: 'cosmicInheritance',
    cost: 27,
    effect: { type: 'startingGenerators', generator: 'fluctuation', count: 10 * GENERATOR_SCALE },
  },
  primordialEchoes: {
    id: 'primordialEchoes',
    cost: 29,
    effect: { type: 'tapMultiplier', factor: 5 },
  },
  baryonSea: {
    id: 'baryonSea',
    cost: 18,
    effect: { type: 'eraMultiplier', era: 'nucleosynthesis', factor: 3 },
  },
  stellarNurseries: {
    id: 'stellarNurseries',
    cost: 22,
    effect: { type: 'eraMultiplier', era: 'stellar', factor: 3 },
  },
  eternalInflation: {
    id: 'eternalInflation',
    cost: 5,
    effect: { type: 'globalMultiplier', factor: 2 },
  },
  singularityResonance: {
    id: 'singularityResonance',
    cost: 25,
    effect: { type: 'singularityMultiplier', factor: 1.5 },
  },
  /** Sin el disco no hay planeta: un solo universo no alcanza para terminar el MVP. */
  protoplanetaryDisk: {
    id: 'protoplanetaryDisk',
    cost: 60,
    effect: { type: 'unlocksProject', project: 'rockyPlanet' },
  },
};
