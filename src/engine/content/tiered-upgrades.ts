import type { TieredUpgradeId } from './ids';
import type { TieredUpgradeDef } from './types';

/** Valores iniciales; los recalibra la tarea 2A.1. */
export const TIERED_UPGRADES: Readonly<Record<TieredUpgradeId, Readonly<TieredUpgradeDef>>> = {
  stellarForge: {
    id: 'stellarForge',
    effect: 'heatTapCap',
    tiers: [
      { cost: 2, value: 2 },
      { cost: 6, value: 5 },
      { cost: 15, value: 10 },
      { cost: 40, value: 25 },
    ],
  },
};
