import type { EraId } from './ids';
import type { EraDef } from './types';

export const ERAS: Record<EraId, EraDef> = {
  quantum: { id: 'quantum', order: 1, unlock: { type: 'always' } },
};
