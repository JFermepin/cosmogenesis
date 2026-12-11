import type { EraId } from './ids';
import type { EraDef } from './types';

/** Costos iniciales = los umbrales de desbloqueo del MVP; los recalibra la tarea 2A.1. */
export const ERAS: Readonly<Record<EraId, Readonly<EraDef>>> = {
  quantum: { id: 'quantum', order: 1, cost: null },
  nucleosynthesis: {
    id: 'nucleosynthesis',
    order: 2,
    cost: { resource: 'hadron', amount: 400 },
  },
  stellar: { id: 'stellar', order: 3, cost: { resource: 'atom', amount: 15000 } },
  planet: { id: 'planet', order: 4, cost: { resource: 'heavyElement', amount: 1 } },
};
