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
  planet: { id: 'planet', order: 4, cost: { resource: 'heavyElement', amount: 1 } },
};
