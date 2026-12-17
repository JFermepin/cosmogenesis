import type { EraId } from './ids';
import type { EraDef } from './types';

/**
 * Costos de las eras, calibrados con `npm run balance`: la Era 2 llega a 10–15 min y la 3
 * (con ella aparecen las estrellas y el primer crunch) hace que el crunch esté disponible a
 * 1–2 h. Los tiempos exactos están en `docs/balance/report.html`.
 */
export const ERAS: Readonly<Record<EraId, Readonly<EraDef>>> = {
  quantum: { id: 'quantum', order: 1, cost: null },
  nucleosynthesis: {
    id: 'nucleosynthesis',
    order: 2,
    cost: { resource: 'hadron', amount: 2500 },
  },
  stellar: { id: 'stellar', order: 3, cost: { resource: 'atom', amount: 250000 } },
  galactic: {
    id: 'galactic',
    order: 4,
    cost: { resource: 'heavyElement', amount: 8000 },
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
    cost: { resource: 'protoplanet', amount: 250000 },
    singularityFactor: 1.5,
  },
  livingEarth: {
    id: 'livingEarth',
    order: 7,
    cost: { resource: 'vapor', amount: 500000 },
    singularityFactor: 1.5,
  },
};
