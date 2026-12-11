import type { EraId } from './ids';
import type { EraDef } from './types';

/**
 * Costos de las eras, calibrados con `npm run balance`: la Era 2 llega a ~11 min, la 3 a ~1,5 h
 * (con ella aparecen las estrellas y el primer crunch) y la Era 4 a ~1,7 h.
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
