import type { EraId } from './ids';
import type { EraDef } from './types';

/**
 * Costos de las eras, afinados con `npm run balance:tune` (frente 3) para que cada era dure lo que
 * dice `ERA_MINUTES_TARGET` (4,5 · 8 · 15 · 62 · 55 · 100 · 120 min). Los tiempos exactos están en
 * `docs/balance/report.html`.
 */
export const ERAS: Readonly<Record<EraId, Readonly<EraDef>>> = {
  quantum: { id: 'quantum', order: 1, cost: null },
  nucleosynthesis: {
    id: 'nucleosynthesis',
    order: 2,
    cost: { resource: 'hadron', amount: 140 },
  },
  stellar: { id: 'stellar', order: 3, cost: { resource: 'atom', amount: 31000 } },
  galactic: {
    id: 'galactic',
    order: 4,
    cost: { resource: 'heavyElement', amount: 800 },
    singularityFactor: 1.5,
  },
  solar: {
    id: 'solar',
    order: 5,
    cost: { resource: 'rareElement', amount: 100000 },
    unlock: { type: 'permanentOwned', upgrade: 'protoplanetaryDisk' },
    singularityFactor: 1.5,
  },
  planet: {
    id: 'planet',
    order: 6,
    cost: { resource: 'protoplanet', amount: 550000 },
    singularityFactor: 1.5,
  },
  livingEarth: {
    id: 'livingEarth',
    order: 7,
    cost: { resource: 'vapor', amount: 1200000 },
    singularityFactor: 1.5,
  },
};
