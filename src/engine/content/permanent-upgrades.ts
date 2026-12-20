import type { PermanentUpgradeId } from './ids';
import type { PermanentUpgradeDef } from './types';

/**
 * Costos ajustados con el simulador de balance (`npm run balance`). Su política compra siempre la más
 * barata que alcance, así que el orden de los costos es el orden de compra del jugador simulado.
 * Con el perfil base cada Big Crunch compra algo:
 * 1º el disco protoplanetario (el simulador lo compra primero: abre la Era solar); después, las
 * tres primeras eras y los globales; y en los últimos crunches, las ×3 de las eras nuevas, que hacen
 * que un Big Crunch tardío siempre pague algo (ver el reporte).
 * El mar de bariones acorta mucho el universo pero baja un poco la ganancia (con la regla del
 * pico del simulador se crunchea antes); las cunas y la resonancia la suben.
 * Frente 3: el disco cuesta 180 ✦ (lo fija el afinador para que la galáctica dure ~62 min) y los ecos
 * primordiales 20 ✦, para que cada universo corto llegue a la galáctica antes que el anterior.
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
    effect: { type: 'startingGenerators', generator: 'fluctuation', count: 10 },
  },
  primordialEchoes: {
    id: 'primordialEchoes',
    cost: 20,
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
  /** Sin el disco no se abre la Era solar: un solo universo no alcanza para terminar el juego. */
  protoplanetaryDisk: {
    id: 'protoplanetaryDisk',
    cost: 180,
    effect: { type: 'unlocksEra', era: 'solar' },
  },
  darkScaffolding: {
    id: 'darkScaffolding',
    cost: 110,
    effect: { type: 'eraMultiplier', era: 'galactic', factor: 3 },
  },
  solarSeeds: {
    id: 'solarSeeds',
    cost: 450,
    effect: { type: 'eraMultiplier', era: 'solar', factor: 3 },
  },
  planetaryMemory: {
    id: 'planetaryMemory',
    cost: 900,
    effect: { type: 'eraMultiplier', era: 'planet', factor: 3 },
  },
  sparkOfLife: {
    id: 'sparkOfLife',
    cost: 1500,
    effect: { type: 'eraMultiplier', era: 'livingEarth', factor: 3 },
  },
};
