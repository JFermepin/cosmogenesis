import type { TieredUpgradeId } from './ids';
import type { TieredUpgradeDef } from './types';

/**
 * Costos en Singularidades, fijados por razonamiento (el simulador no modela el calor ni la
 * Forja): el nivel 1 se paga con las ✦ del primer crunch del perfil base y el último no antes
 * del tercero (lo verifica `balance.test.ts` con las cifras del simulador).
 */
export const TIERED_UPGRADES: Readonly<Record<TieredUpgradeId, Readonly<TieredUpgradeDef>>> = {
  stellarForge: {
    id: 'stellarForge',
    effect: 'heatTapCap',
    tiers: [
      { cost: 10, value: 2 },
      { cost: 25, value: 5 },
      { cost: 60, value: 10 },
      { cost: 150, value: 25 },
    ],
  },
};
