import type { TieredUpgradeId } from './ids';
import type { TieredUpgradeDef } from './types';

/**
 * Costos en Singularidades, fijados por razonamiento (el simulador no modela el calor ni la
 * Forja): `balance.test.ts` verifica, con las ✦ de los crunches que
 * hace el simulador (en el pico de la regla del pico, no apenas está disponible), que el nivel 1
 * se paga con las del primer crunch y el último no antes del tercero. Un jugador que crunchea
 * antes junta menos ✦ por crunch; el reporte muestra la ganancia al estar disponible.
 */
export const TIERED_UPGRADES: Readonly<Record<TieredUpgradeId, Readonly<TieredUpgradeDef>>> = {
  stellarForge: {
    id: 'stellarForge',
    effect: 'heatTapCap',
    tiers: [
      { cost: 10, value: 2 },
      { cost: 25, value: 5 },
      { cost: 60, value: 10 },
      { cost: 200, value: 25 },
    ],
  },
  // Costos verificados en balance.test: el nivel 1 con las ✦ del primer crunch; el último, no
  // antes del tercero (los universos con eras nuevas dan más ✦ por crunch).
  phenomenonFrequency: {
    id: 'phenomenonFrequency',
    effect: 'phenomenonInterval',
    tiers: [
      { cost: 15, value: 0.9 },
      { cost: 45, value: 0.82 },
      { cost: 170, value: 0.74 },
    ],
  },
};
