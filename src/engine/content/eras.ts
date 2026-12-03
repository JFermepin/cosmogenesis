import type { EraId } from './ids';
import type { EraDef } from './types';

export const ERAS: Readonly<Record<EraId, Readonly<EraDef>>> = {
  quantum: { id: 'quantum', order: 1, unlock: { type: 'always' } },
};
