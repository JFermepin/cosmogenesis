import type { EraId } from './ids';
import type { EraDef } from './types';

export const ERAS: Readonly<Record<EraId, Readonly<EraDef>>> = {
  quantum: { id: 'quantum', order: 1, unlock: { type: 'always' } },
  nucleosynthesis: {
    id: 'nucleosynthesis',
    order: 2,
    unlock: { type: 'resourceAtLeast', resource: 'hadron', amount: 400 },
  },
  stellar: {
    id: 'stellar',
    order: 3,
    unlock: { type: 'resourceAtLeast', resource: 'atom', amount: 15000 },
  },
  planet: {
    id: 'planet',
    order: 4,
    unlock: { type: 'resourceAtLeast', resource: 'heavyElement', amount: 1 },
  },
};
